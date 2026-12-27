import { IMAGES_DIR, LOCAL_FOLDER_MISSING_MESSAGE, SOURCE, SYNC_COMMIT_MESSAGE } from "../config/constants.js";
import { isConnected, isGitHubActive, isLocalActive, state } from "../config/state.js";
import { setBanner } from "../dom/helpers.js";
import { sortGames } from "../models/game.js";
import { getNowIsoUtc, normalizeIsoUtc } from "../utils/date.js";
import {
  collectManagedImageNames,
  isManagedScreenshotName,
} from "../utils/images.js";
import { deleteGithubFile } from "../services/github-api.js";
import {
  fetchGamesFromGitHub,
  listGitHubImages,
  readGitHubScreenshotBytes,
  saveGamesToGitHub,
  writeGitHubScreenshotBytes,
} from "../services/github-library.js";
import { saveAutoSyncPreference } from "../services/storage.js";
import {
  deleteLocalScreenshotFile,
  fetchGamesFromLocalFolder,
  getImageUrlKey,
  listLocalImageNames,
  readLocalScreenshotFile,
  revokeImageObjectUrls,
  writeGamesToLocalFolder,
  writeLocalScreenshotFile,
} from "../services/local-library.js";
import { setBusy, updateUi } from "../ui/view.js";
import { renderGames } from "./games-list.js";
import {
  ensureActiveLocalFolder,
  isMissingFolderError,
  showFolderErrorAndReturnToLogin,
} from "./session.js";

async function copyGamesToGitHub(games, updatedAt, commitMessage = SYNC_COMMIT_MESSAGE) {
  const timestamp = normalizeIsoUtc(updatedAt) || getNowIsoUtc();
  const neededNames = collectManagedImageNames(games);
  const remoteImages = await listGitHubImages();

  for (const fileName of neededNames) {
    const localFile = await readLocalScreenshotFile(state.localHandle, fileName);
    if (localFile) {
      const bytes = new Uint8Array(await localFile.arrayBuffer());
      await writeGitHubScreenshotBytes(fileName, bytes, commitMessage, remoteImages.get(fileName)?.sha);
    }
  }

  const neededSet = new Set(neededNames);
  for (const [existingName, entry] of remoteImages) {
    if (neededSet.has(existingName) || !isManagedScreenshotName(existingName) || !entry.sha) continue;
    await deleteGithubFile(`${IMAGES_DIR}/${existingName}`, entry.sha, commitMessage);
  }

  await saveGamesToGitHub(games, commitMessage, timestamp);
}

async function copyGamesToLocal(games, updatedAt) {
  const timestamp = normalizeIsoUtc(updatedAt) || getNowIsoUtc();
  const neededNames = collectManagedImageNames(games);

  for (const fileName of neededNames) {
    const remoteScreenshot = await readGitHubScreenshotBytes(fileName);
    if (remoteScreenshot?.bytes) {
      const blob = new Blob([remoteScreenshot.bytes], { type: remoteScreenshot.mime });
      await writeLocalScreenshotFile(state.localHandle, fileName, blob);
    }
  }

  const neededSet = new Set(neededNames);
  for (const existingName of await listLocalImageNames(state.localHandle)) {
    if (neededSet.has(existingName) || !isManagedScreenshotName(existingName)) continue;
    await deleteLocalScreenshotFile(state.localHandle, existingName);
    revokeImageObjectUrls(getImageUrlKey(existingName));
  }

  await writeGamesToLocalFolder(state.localHandle, games, timestamp);
}

function pickMostRecentSource(githubData, githubTimestamp, localData, localTimestamp) {
  const githubMs = githubTimestamp ? Date.parse(githubTimestamp) : 0;
  const localMs = localTimestamp ? Date.parse(localTimestamp) : 0;
  if (githubMs > localMs) return SOURCE.GITHUB;
  if (localMs > githubMs) return SOURCE.LOCAL;
  return githubData.items.length >= localData.items.length ? SOURCE.GITHUB : SOURCE.LOCAL;
}

export async function loadAndSyncSources({ forceSync = false } = {}) {
  const githubActive = isGitHubActive();
  const localActive = isLocalActive();
  if (!githubActive && !localActive) {
    state.games = [];
    return;
  }

  if (localActive) await ensureActiveLocalFolder({ prompt: false });

  const githubData = githubActive ? await fetchGamesFromGitHub() : null;
  const localData = isLocalActive() ? await fetchGamesFromLocalFolder(state.localHandle) : null;

  if (githubData && localData) {
    await reconcileSources(githubData, localData, forceSync);
  } else if (githubData) {
    state.githubUpdatedAt = normalizeIsoUtc(githubData.updatedAt);
    state.games = sortGames(githubData.items);
  } else if (localData) {
    state.localUpdatedAt = normalizeIsoUtc(localData.updatedAt);
    state.games = sortGames(localData.items);
  }
}

async function reconcileSources(githubData, localData, forceSync) {
  const githubTimestamp = normalizeIsoUtc(githubData.updatedAt);
  const localTimestamp = normalizeIsoUtc(localData.updatedAt);
  state.githubUpdatedAt = githubTimestamp;
  state.localUpdatedAt = localTimestamp;

  if (githubTimestamp && localTimestamp && githubTimestamp === localTimestamp) {
    const larger = githubData.items.length >= localData.items.length ? githubData : localData;
    state.games = sortGames(larger.items);
    return;
  }

  const latestSource = pickMostRecentSource(githubData, githubTimestamp, localData, localTimestamp);
  const latestData = latestSource === SOURCE.GITHUB ? githubData : localData;
  const latestTimestamp = latestSource === SOURCE.GITHUB ? githubTimestamp : localTimestamp;

  if (!state.autoSync && !forceSync) {
    state.games = sortGames(latestData.items);
    return;
  }

  const syncTimestamp = latestTimestamp || getNowIsoUtc();
  const records = latestData.items.map((item) => item.data);
  if (latestSource === SOURCE.GITHUB) {
    await copyGamesToLocal(records, syncTimestamp);
    state.games = sortGames((await fetchGamesFromLocalFolder(state.localHandle)).items);
  } else {
    await copyGamesToGitHub(records, syncTimestamp, SYNC_COMMIT_MESSAGE);
    state.games = sortGames((await fetchGamesFromGitHub()).items);
  }
}

export async function handleAutoSyncToggle() {
  if (!isConnected() || state.busy) return;
  state.autoSync = !state.autoSync;
  saveAutoSyncPreference(state.autoSync);
  updateUi();

  const shouldSyncNow = state.autoSync && isGitHubActive() && isLocalActive();
  if (!shouldSyncNow) return;

  setBanner("");
  setBusy(true, "Syncing...");
  try {
    revokeImageObjectUrls();
    await loadAndSyncSources({ forceSync: true });
    renderGames();
  } catch (err) {
    if (isLocalActive() && isMissingFolderError(err)) {
      await showFolderErrorAndReturnToLogin(LOCAL_FOLDER_MISSING_MESSAGE, {
        clearSaved: true,
      });
      return;
    }
    setBanner(`Sync failed: ${err.message}`);
  } finally {
    setBusy(false);
  }
}
