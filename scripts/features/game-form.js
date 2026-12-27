import {
  ALLOWED_IMAGE_MIMES,
  BYTES_PER_MEGABYTE,
  MAX_IMAGE_BYTES,
  PLATFORMS,
  CONFIRM_CHOICE,
} from "../config/constants.js";
import { isConnected, state } from "../config/state.js";
import { dom, formFields } from "../dom/elements.js";
import {
  clearInvalidFields,
  createElement,
  setBanner,
  setError,
  setFieldInvalid,
} from "../dom/helpers.js";
import { normalizePlatform } from "../models/game.js";
import { confirmAction } from "../ui/confirm-dialog.js";
import { syncPickers } from "../ui/pickers.js";
import { setMenuOpen, syncModalLayers } from "../ui/view.js";
import { getTodayDisplayDate, getTodayIso, normalizeDate, toIsoDate } from "../utils/date.js";
import { isSafeImageUrl } from "../utils/images.js";
import { FALLBACK_SLUG, normalizeNameKey, slugify } from "../utils/text.js";
import {
  checkLocalFolderAccess,
} from "./session.js";
import { releaseDraftPreviewUrl, renderDraftScreenshot } from "./screenshot-preview.js";

function populatePlatforms(selected = "") {
  dom.platformSelect.replaceChildren();

  const placeholder = createElement("option", { text: "Select platform", attributes: { value: "" } });
  placeholder.disabled = true;
  placeholder.hidden = true;
  dom.platformSelect.append(placeholder);

  for (const name of PLATFORMS) {
    dom.platformSelect.append(createElement("option", { text: name, attributes: { value: name } }));
  }
  dom.platformSelect.value = normalizePlatform(selected);
}

// ---- Open / close --------------------------------------------------------

async function openModal(item = null) {
  if (!isConnected() || state.busy) return;
  if (!(await checkLocalFolderAccess())) return;
  setMenuOpen(false);
  setBanner("");
  setError(dom.modalError, "");
  clearInvalidFields(formFields);

  const isEdit = Boolean(item);
  const title = isEdit ? item.data.title : "";
  const platform = isEdit ? normalizePlatform(item.data.platform) : "";
  const createdAt = isEdit
    ? normalizeDate(item.data.createdAt) || getTodayDisplayDate()
    : getTodayDisplayDate();
  const screenshotUrl = isEdit && isSafeImageUrl(item.screenshotUrl) ? item.screenshotUrl : null;

  state.editingId = isEdit ? item.id : null;
  state.draft = { title, platform, createdAt, screenshotUrl, file: null, removeScreenshot: false };

  dom.deleteGameButton.hidden = !isEdit;
  dom.titleInput.value = title;
  populatePlatforms(platform);
  dom.dateInput.value = toIsoDate(createdAt) || getTodayIso();
  syncPickers();
  renderDraftScreenshot();
  dom.gameModal.hidden = false;
  syncModalLayers();
  dom.titleInput.focus();
}

export function openCreateModal() {
  return openModal(null);
}

export function openEditModal(item) {
  return openModal(item);
}

export function closeModal() {
  releaseDraftPreviewUrl();
  setError(dom.modalError, "");
  clearInvalidFields(formFields);
  state.editingId = null;
  state.draft = null;
  dom.gameModal.hidden = true;
  syncModalLayers();
}

export function hasDraftChanges() {
  if (!state.draft) return false;
  if (state.draft.file || state.draft.removeScreenshot) return true;
  return (
    dom.titleInput.value.trim() !== state.draft.title ||
    normalizePlatform(dom.platformSelect.value) !== state.draft.platform ||
    (normalizeDate(dom.dateInput.value) || "") !== state.draft.createdAt
  );
}

export async function requestCloseModal() {
  if (dom.gameModal.hidden || state.busy) return;
  if (hasDraftChanges()) {
    const choice = await confirmAction({
      title: "Unsaved changes",
      message: "Discard changes made to this game?",
      actions: [
        { label: "Keep editing", value: CONFIRM_CHOICE.STAY, variant: "secondary" },
        { label: "Discard", value: CONFIRM_CHOICE.DISCARD, variant: "danger" },
      ],
    });
    if (choice !== CONFIRM_CHOICE.DISCARD) return;
  }
  closeModal();
}

// ---- Validation ----------------------------------------------------------

function findDuplicateGame(title, excludeId = null) {
  const key = normalizeNameKey(title);
  if (!key) return null;
  const slug = slugify(title);
  return (
    state.games.find((game) => {
      if (game.id === excludeId) return false;
      if (normalizeNameKey(game.data.title) === key) return true;
      return slug !== FALLBACK_SLUG && slugify(game.data.title) === slug;
    }) || null
  );
}

export function validateForm() {
  clearInvalidFields(formFields);
  setError(dom.modalError, "");

  const title = dom.titleInput.value.trim();
  const platform = normalizePlatform(dom.platformSelect.value);
  const rawDate = dom.dateInput.value.trim();
  const createdAt = normalizeDate(rawDate);
  const duplicateGame = title ? findDuplicateGame(title, state.editingId) : null;
  const duplicate = Boolean(duplicateGame);

  let firstInvalid = null;
  const flag = (input) => {
    setFieldInvalid(input, true);
    firstInvalid = firstInvalid || input;
  };

  if (!title || duplicate) flag(dom.titleInput);
  if (!platform) flag(dom.platformSelect);
  if (!rawDate || !createdAt) flag(dom.dateInput);

  if (!firstInvalid) return { title, platform, createdAt };

  setError(
    dom.modalError,
    duplicate ? `A game named "${duplicateGame.data.title}" already exists.` : "Please complete game, platform, and date."
  );
  firstInvalid.focus();
  return null;
}

// ---- Image selection -----------------------------------------------------

export async function handleImageSelected() {
  const file = dom.imagePicker.files?.[0];
  dom.imagePicker.value = "";
  if (!file || !state.draft || state.busy) return;
  if (!(await checkLocalFolderAccess((message) => setError(dom.modalError, message)))) return;

  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    setError(dom.modalError, "Unsupported image format. Use PNG, JPG, WEBP, or GIF.");
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    setError(dom.modalError, `Image exceeds the ${MAX_IMAGE_BYTES / BYTES_PER_MEGABYTE} MB limit.`);
    return;
  }

  setError(dom.modalError, "");
  releaseDraftPreviewUrl();
  const tempUrl = URL.createObjectURL(file);
  state.draft.tempUrl = tempUrl;
  state.draft.file = file;
  state.draft.removeScreenshot = false;
  state.draft.screenshotUrl = tempUrl;
  renderDraftScreenshot();
}
