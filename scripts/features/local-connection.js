import {
  ERROR_TARGET,
  SELECTED_FOLDER_MISSING_MESSAGE,
} from "../config/constants.js";
import { isGitHubActive, isLocalActive, state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { setBanner, setError, setFieldInvalid } from "../dom/helpers.js";
import { sortGames } from "../models/game.js";
import { fetchGamesFromGitHub } from "../services/github-library.js";
import { clearSavedFolderHandle, saveFolderHandle, setRememberedLocalSession } from "../services/folder-handle-store.js";
import { ensureFolderPermission, supportsLocalFolders, verifyFolderExists } from "../services/local-library.js";
import { setBusy, setMenuOpen, syncLocalFolderInput, updateUi } from "../ui/view.js";
import { normalizeIsoUtc } from "../utils/date.js";
import { renderGames } from "./games-list.js";
import {
  clearLoginErrors,
  disconnectLocalState,
  isMissingFolderError,
  resetToLogin,
} from "./session.js";
import { loadAndSyncSources } from "./sync.js";

function getLocalErrorElement(target) {
  return target === ERROR_TARGET.MENU ? dom.menuError : dom.localFolderError;
}

async function openLocalFolder(handle, { errorTarget = ERROR_TARGET.LOCAL } = {}) {
  const errorElement = getLocalErrorElement(errorTarget);
  setError(errorElement, "");
  setBusy(true, "Loading local folder...");
  try {
    const shouldRemember = Boolean(state.rememberLocalDraft);
    state.localHandle = handle;
    state.pendingFolderHandle = null;
    state.localUpdatedAt = "";
    await loadAndSyncSources();
    await saveFolderHandle(handle);
    setRememberedLocalSession(shouldRemember);
    clearLoginErrors();
    updateUi();
    renderGames();
    return true;
  } catch (err) {
    if (isMissingFolderError(err)) {
      await clearSavedFolderHandle();
      disconnectLocalState({ clearRemembered: true });
      setError(errorElement, SELECTED_FOLDER_MISSING_MESSAGE);
    } else {
      disconnectLocalState({ clearRemembered: false });
      setError(errorElement, `Could not open folder: ${err.message}`);
    }
    updateUi();
    return false;
  } finally {
    setBusy(false);
  }
}

async function pickLocalFolder(errorTarget = ERROR_TARGET.LOCAL) {
  const errorElement = getLocalErrorElement(errorTarget);
  if (!supportsLocalFolders()) {
    setError(errorElement, "Your browser does not support local folders (File System Access API).");
    return null;
  }
  try {
    return await window.showDirectoryPicker({ mode: "readwrite" });
  } catch (err) {
    if (err.name !== "AbortError") {
      setError(errorElement, `Error selecting folder: ${err.message}`);
    }
    return null;
  }
}

export async function chooseLocalFolder({ errorTarget = ERROR_TARGET.LOCAL } = {}) {
  const input = errorTarget === ERROR_TARGET.MENU ? dom.menuLocalFolderInput : dom.localFolderInput;
  if (state.busy || (errorTarget === ERROR_TARGET.MENU && isLocalActive())) return;
  setBanner("");
  clearLoginErrors();
  setFieldInvalid(input, false);

  const handle = await pickLocalFolder(errorTarget);
  if (!handle) return;
  state.pendingFolderHandle = handle;
  syncLocalFolderInput();
}

export async function activateSelectedLocalFolder(errorTarget = ERROR_TARGET.LOCAL) {
  const errorElement = getLocalErrorElement(errorTarget);
  const input = errorTarget === ERROR_TARGET.MENU ? dom.menuLocalFolderInput : dom.localFolderInput;
  setBanner("");
  clearLoginErrors();
  setFieldInvalid(input, false);

  const handle = state.pendingFolderHandle || state.savedFolderHandle;
  if (!handle) {
    setFieldInvalid(input, true);
    setError(errorElement, "Select a local folder first.");
    return false;
  }

  try {
    await verifyFolderExists(handle);
  } catch (err) {
    if (isMissingFolderError(err)) {
      if (handle === state.pendingFolderHandle) state.pendingFolderHandle = null;
      if (handle === state.savedFolderHandle) {
        state.savedFolderHandle = null;
        await clearSavedFolderHandle();
      }
      syncLocalFolderInput();
      setFieldInvalid(input, true);
      setError(errorElement, SELECTED_FOLDER_MISSING_MESSAGE);
      updateUi();
      return false;
    }
  }

  if (!(await ensureFolderPermission(handle, true))) {
    setError(errorElement, "Permission was not granted for the selected folder.");
    return false;
  }

  return openLocalFolder(handle, { errorTarget });
}

export async function disconnectLocalSource() {
  if (state.busy || !isLocalActive()) return;
  disconnectLocalState({ clearRemembered: true });
  setMenuOpen(false);

  if (!isGitHubActive()) {
    await resetToLogin({ clearRemembered: false });
    return;
  }

  setBusy(true, "Loading GitHub...");
  try {
    const result = await fetchGamesFromGitHub();
    state.githubUpdatedAt = normalizeIsoUtc(result.updatedAt);
    state.games = sortGames(result.items);
    updateUi();
    renderGames();
  } catch (err) {
    setBanner(`Could not load GitHub: ${err.message}`);
  } finally {
    setBusy(false);
  }
}
