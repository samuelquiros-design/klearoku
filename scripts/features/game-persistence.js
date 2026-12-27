import {
  IMAGES_DIR,
  LOCAL_FOLDER_MISSING_MESSAGE,
  CONFIRM_CHOICE,
} from "../config/constants.js";
import { isConnected, isGitHubActive, isLocalActive, state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { setBanner, setError } from "../dom/helpers.js";
import { createGameRecord, getImageStatus, sortGames } from "../models/game.js";
import { saveGamesToGitHub } from "../services/github-library.js";
import {
  deleteLocalScreenshotFile,
  getImageUrlKey,
  revokeImageObjectUrls,
  writeGamesToLocalFolder,
} from "../services/local-library.js";
import { confirmAction } from "../ui/confirm-dialog.js";
import { setBusy } from "../ui/view.js";
import { getNowIsoUtc } from "../utils/date.js";
import { buildImageFileName, extractManagedImageName, isRemoteImageUrl } from "../utils/images.js";
import { slugify } from "../utils/text.js";
import { closeModal, hasDraftChanges, validateForm } from "./game-form.js";
import { renderGames } from "./games-list.js";
import {
  ensureActiveLocalFolder,
  isMissingFolderError,
  showFolderErrorAndReturnToLogin,
  checkLocalFolderAccess,
} from "./session.js";
import { releaseDraftPreviewUrl } from "./screenshot-preview.js";
import { deleteGitHubScreenshot, readSourceScreenshotBytes, removeReplacedGitHubScreenshot, removeReplacedLocalScreenshot, storeScreenshot } from "./screenshot-storage.js";

const LOCAL_LABEL = "the local folder";
const GITHUB_LABEL = "GitHub";

// ---- Save ----------------------------------------------------------------

function buildNextRecords(existingItem, record) {
  return existingItem
    ? state.games.map((game) => (game.id === existingItem.id ? record : game.data))
    : [...state.games.map((game) => game.data), record];
}

async function writeToActiveSources(writers) {
  const written = [];
  for (const { label, isActive, write } of writers) {
    if (!isActive()) continue;
    try {
      await write();
      written.push(label);
    } catch (error) {
      if (written.length === 0) throw error;
      return `Saved to ${written.join(" and ")}, but ${label} could not be updated (${error.message}). It will catch up on the next save or sync.`;
    }
  }
  return "";
}

function applySavedItem(existingItem, savedItem) {
  if (existingItem) {
    Object.assign(existingItem, savedItem);
  } else {
    state.games.push(savedItem);
  }
  state.games = sortGames(state.games);
}

async function persistGame(formValues, existingItem = null) {
  const commitMessage = `"${formValues.title}" ${existingItem ? "updated" : "added"}`;
  const nowTimestamp = getNowIsoUtc();
  const slug = slugify(formValues.title);
  const oldName = existingItem ? extractManagedImageName(existingItem.data.image) : "";
  const screenshotPayload = await readSourceScreenshotBytes(existingItem, oldName);

  const { removeScreenshot } = state.draft;
  const keptLink =
    !screenshotPayload && !removeScreenshot && isRemoteImageUrl(existingItem?.data.image) ? existingItem.data.image : "";
  const newName = screenshotPayload ? buildImageFileName(slug, screenshotPayload.ext) : "";
  const record = createGameRecord({
    title: formValues.title,
    platform: formValues.platform,
    createdAt: formValues.createdAt,
    image: screenshotPayload ? `./${IMAGES_DIR}/${newName}` : keptLink,
  });

  let screenshotUrl = keptLink || null;
  let imageSha = existingItem?.imageSha || null;
  if (screenshotPayload) {
    ({ screenshotUrl, imageSha } = await storeScreenshot({
      screenshotPayload,
      slug,
      newName,
      oldName,
      existingItem,
      commitMessage,
    }));
  }
  const replacedName = oldName !== newName ? oldName : "";
  const nextRecords = buildNextRecords(existingItem, record);
  const warning = await writeToActiveSources([
    { label: LOCAL_LABEL, isActive: isLocalActive, write: async () => {
        await writeGamesToLocalFolder(state.localHandle, nextRecords, nowTimestamp);
        if (replacedName) await removeReplacedLocalScreenshot(replacedName);
      } },
    { label: GITHUB_LABEL, isActive: isGitHubActive, write: async () => {
        await saveGamesToGitHub(nextRecords, commitMessage, nowTimestamp);
        if (replacedName) await removeReplacedGitHubScreenshot(replacedName, existingItem, commitMessage);
      } },
  ]);
  releaseDraftPreviewUrl();

  applySavedItem(existingItem, {
    id: existingItem ? existingItem.id : `${Date.now()}-${slug}`,
    data: record,
    screenshotUrl,
    imageStatus: getImageStatus(screenshotUrl),
    imageName: newName,
    imageSha,
  });
  return warning;
}

export async function handleSaveForm() {
  if (!isConnected() || !state.draft || state.busy) return;

  if (state.editingId && !hasDraftChanges()) {
    closeModal();
    return;
  }

  const values = validateForm();
  if (!values) return;

  const existing = state.editingId
    ? state.games.find((game) => game.id === state.editingId) || null
    : null;
  if (state.editingId && !existing) return;

  setBusy(true, "Saving game...");
  try {
    if (!(await ensureActiveLocalFolder({ prompt: true }))) return;
    const warning = await persistGame(values, existing);
    closeModal();
    renderGames();
    if (warning) setBanner(warning);
  } catch (err) {
    if (isLocalActive() && isMissingFolderError(err)) {
      await showFolderErrorAndReturnToLogin(LOCAL_FOLDER_MISSING_MESSAGE, { clearSaved: true });
      return;
    }
    setError(dom.modalError, `Could not save: ${err.message}`);
  } finally {
    setBusy(false);
  }
}

// ---- Delete --------------------------------------------------------------

async function removeGame(item) {
  const commitMessage = `"${item.data.title}" deleted`;
  const nowTimestamp = getNowIsoUtc();
  const fileName = extractManagedImageName(item.data.image);
  const remaining = state.games.filter((game) => game.id !== item.id).map((game) => game.data);

  const warning = await writeToActiveSources([
    {
      label: LOCAL_LABEL,
      isActive: isLocalActive,
      write: async () => {
        await writeGamesToLocalFolder(state.localHandle, remaining, nowTimestamp);
        if (!fileName) return;
        await deleteLocalScreenshotFile(state.localHandle, fileName);
        revokeImageObjectUrls(getImageUrlKey(fileName));
      },
    },
    {
      label: GITHUB_LABEL,
      isActive: isGitHubActive,
      write: async () => {
        await saveGamesToGitHub(remaining, commitMessage, nowTimestamp);
        if (!fileName) return;
        const knownSha = fileName === item.imageName ? item.imageSha : null;
        await deleteGitHubScreenshot(fileName, knownSha, commitMessage);
      },
    },
  ]);

  state.games = sortGames(state.games.filter((game) => game.id !== item.id));
  return warning;
}

export async function handleDeleteGame() {
  if (!isConnected() || !state.editingId || state.busy) return;
  const item = state.games.find((game) => game.id === state.editingId);
  if (!item) return;

  if (!(await checkLocalFolderAccess((message) => setError(dom.modalError, message)))) return;

  const choice = await confirmAction({
    title: "Delete game",
    message: `Delete "${item.data.title}" and its screenshot?`,
    actions: [
      { label: "Cancel", value: CONFIRM_CHOICE.CANCEL, variant: "secondary" },
      { label: "Delete", value: CONFIRM_CHOICE.DELETE, variant: "danger" },
    ],
  });
  if (choice !== CONFIRM_CHOICE.DELETE) return;

  setBusy(true, "Deleting game...");
  try {
    if (!(await ensureActiveLocalFolder({ prompt: true }))) return;
    const warning = await removeGame(item);
    closeModal();
    renderGames();
    if (warning) setBanner(warning);
  } catch (err) {
    if (isLocalActive() && isMissingFolderError(err)) {
      await showFolderErrorAndReturnToLogin(LOCAL_FOLDER_MISSING_MESSAGE, { clearSaved: true });
      return;
    }
    setBanner(`Error deleting game: ${err.message}`);
  } finally {
    setBusy(false);
  }
}
