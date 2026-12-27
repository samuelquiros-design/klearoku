import {
  ERROR_TARGET,
  LOCAL_FOLDER_MISSING_MESSAGE,
  CONFIRM_CHOICE,
} from "../config/constants.js";
import { isGitHubActive, isLocalActive, state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { setBanner, setError } from "../dom/helpers.js";
import { sortGames } from "../models/game.js";
import { clearRememberedGitHubSession } from "../services/github-session.js";
import { fetchGamesFromGitHub } from "../services/github-library.js";
import {
  clearSavedFolderHandle,
  setRememberedLocalSession,
} from "../services/folder-handle-store.js";
import {
  ensureFolderPermission,
  revokeImageObjectUrls,
  verifyFolderExists,
} from "../services/local-library.js";
import { confirmAction } from "../ui/confirm-dialog.js";
import { closeScreenshotViewer } from "../ui/screenshot-viewer.js";
import { setBusy, setMenuOpen, syncLocalFolderInput, updateUi } from "../ui/view.js";
import { closeModal } from "./game-form.js";
import { renderGames } from "./games-list.js";

export function isMissingFolderError(err) {
  return err?.name === "NotFoundError" || err?.name === "InvalidStateError";
}

export function clearLoginErrors() {
  setError(dom.connectError, "");
  setError(dom.localFolderError, "");
  setError(dom.menuError, "");
}

export function setRememberGithubDraft(enabled) {
  state.rememberGithubDraft = Boolean(enabled);
  dom.rememberGithubConnectCheckbox.checked = state.rememberGithubDraft;
  dom.rememberGithubMenuCheckbox.checked = state.rememberGithubDraft;
}

export function setRememberLocalDraft(enabled) {
  state.rememberLocalDraft = Boolean(enabled);
  dom.rememberLocalConnectCheckbox.checked = state.rememberLocalDraft;
  dom.rememberLocalMenuCheckbox.checked = state.rememberLocalDraft;
}

export function disconnectGitHubState({ clearRemembered = true } = {}) {
  state.github = null;
  state.notesFileSha = null;
  state.githubUpdatedAt = "";
  dom.tokenInput.value = "";
  dom.menuTokenInput.value = "";
  if (clearRemembered) {
    clearRememberedGitHubSession();
    setRememberGithubDraft(false);
  }
}

export function disconnectLocalState({ clearRemembered = true } = {}) {
  state.localHandle = null;
  state.localUpdatedAt = "";
  revokeImageObjectUrls();
  if (clearRemembered) {
    setRememberedLocalSession(false);
    setRememberLocalDraft(false);
  }
  syncLocalFolderInput();
}

export async function resetToLogin({ message = "", target = ERROR_TARGET.CONNECT, clearRemembered = true } = {}) {
  setMenuOpen(false);
  closeScreenshotViewer();
  closeModal();
  revokeImageObjectUrls();
  disconnectGitHubState({ clearRemembered });
  disconnectLocalState({ clearRemembered });
  state.games = [];
  setBanner("");
  clearLoginErrors();
  if (message) {
    setError(target === ERROR_TARGET.LOCAL ? dom.localFolderError : dom.connectError, message);
  }
  updateUi();
  renderGames();
}

export async function showFolderErrorAndReturnToLogin(
  message = LOCAL_FOLDER_MISSING_MESSAGE,
  { clearSaved = true } = {}
) {
  setMenuOpen(false);
  setBusy(false);
  await confirmAction({
    title: "Local folder error",
    message,
    actions: [{ label: "OK", value: CONFIRM_CHOICE.OK }],
  });
  if (clearSaved) await clearSavedFolderHandle();
  disconnectLocalState({ clearRemembered: clearSaved });

  if (!isGitHubActive()) {
    await resetToLogin({ message, target: ERROR_TARGET.LOCAL, clearRemembered: false });
    return;
  }
  try {
    state.games = sortGames((await fetchGamesFromGitHub()).items);
  } catch (err) {
    await resetToLogin({ clearRemembered: false });
    setBanner(`${message} Could not reload GitHub (${err.message}). Reload to try again.`);
    return;
  }
  setBanner(`${message} Kept GitHub active.`);
  updateUi();
  renderGames();
}

export async function ensureActiveLocalFolder({ prompt = false } = {}) {
  if (!isLocalActive()) return true;
  try {
    await verifyFolderExists(state.localHandle);
    const granted = await ensureFolderPermission(state.localHandle, prompt);
    if (!granted) {
      await showFolderErrorAndReturnToLogin(
        "Permission for the local folder is no longer granted.",
        { clearSaved: false }
      );
      return false;
    }
    return true;
  } catch (err) {
    if (isMissingFolderError(err)) {
      await showFolderErrorAndReturnToLogin(LOCAL_FOLDER_MISSING_MESSAGE, {
        clearSaved: true,
      });
      return false;
    }
    throw err;
  }
}

export async function checkLocalFolderAccess(showError = setBanner) {
  try {
    return await ensureActiveLocalFolder();
  } catch (err) {
    showError(`Could not access the local folder: ${err.message}`);
    return false;
  }
}
