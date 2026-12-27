import { SAVED_FOLDER_MISSING_MESSAGE } from "../config/constants.js";
import { isConnected, isGitHubActive, isLocalActive, state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { setBanner, setError } from "../dom/helpers.js";
import { isGitHubCredentialError } from "../services/github-api.js";
import { fetchGamesFromGitHub } from "../services/github-library.js";
import { loadRememberedGitHubSession } from "../services/github-session.js";
import {
  clearSavedFolderHandle,
  isLocalSessionRemembered,
  loadSavedFolderHandle,
} from "../services/folder-handle-store.js";
import { ensureFolderPermission, supportsLocalFolders, verifyFolderExists } from "../services/local-library.js";
import { setBusy, syncLocalFolderInput } from "../ui/view.js";
import { renderGames } from "./games-list.js";
import {
  disconnectGitHubState,
  disconnectLocalState,
  isMissingFolderError,
  resetToLogin,
  setRememberGithubDraft,
  setRememberLocalDraft,
} from "./session.js";
import { loadAndSyncSources } from "./sync.js";

async function loadRememberedFolder(rememberedLocal) {
  if (!supportsLocalFolders()) return null;

  const handle = await loadSavedFolderHandle();
  if (!handle) return null;

  try {
    await verifyFolderExists(handle);
  } catch (err) {
    if (isMissingFolderError(err)) {
      await clearSavedFolderHandle();
      if (rememberedLocal) {
        setRememberLocalDraft(false);
        setError(dom.localFolderError, SAVED_FOLDER_MISSING_MESSAGE);
      }
      return null;
    }
  }

  state.savedFolderHandle = handle;
  return handle;
}

async function restoreGitHub(remembered) {
  state.github = { owner: remembered.owner, repo: remembered.repo, token: remembered.token };
  state.notesFileSha = null;
  state.githubUpdatedAt = "";
  try {
    await fetchGamesFromGitHub();
    dom.repoInput.value = remembered.slug;
    dom.menuRepoInput.value = remembered.slug;
    return "";
  } catch (err) {
    if (isGitHubCredentialError(err)) {
      disconnectGitHubState({ clearRemembered: true });
      return `Saved GitHub session could not be restored (${err.message}).`;
    }
    disconnectGitHubState({ clearRemembered: false });
    return `Could not reach GitHub (${err.message}). Your saved session was kept: reload to try again.`;
  }
}

async function restoreLocalFolder(savedHandle) {
  try {
    if (await ensureFolderPermission(savedHandle, false)) {
      state.localHandle = savedHandle;
      state.localUpdatedAt = "";
      return false;
    }
    return true;
  } catch (err) {
    if (isMissingFolderError(err)) {
      state.savedFolderHandle = null;
      await clearSavedFolderHandle();
      disconnectLocalState({ clearRemembered: true });
      setError(dom.localFolderError, SAVED_FOLDER_MISSING_MESSAGE);
    }
    return false;
  }
}

function reportRestoreIssues(githubErrorMessage, localNeedsGesture) {
  if (githubErrorMessage) {
    if (isConnected()) setBanner(githubErrorMessage);
    else setError(dom.connectError, githubErrorMessage);
  }
  if (localNeedsGesture) {
    if (isConnected()) {
      setBanner('Click "Add local folder" in the menu to grant folder permission.');
    } else {
      setError(dom.localFolderError, 'Click "Use local folder" to grant folder permission.');
    }
  }
}

export async function restoreRememberedSources() {
  const rememberedGitHub = loadRememberedGitHubSession();
  const rememberedLocal = isLocalSessionRemembered();
  setRememberGithubDraft(Boolean(rememberedGitHub));
  setRememberLocalDraft(rememberedLocal);

  const savedHandle = await loadRememberedFolder(rememberedLocal);
  syncLocalFolderInput();

  const canTryLocal = rememberedLocal && Boolean(savedHandle);
  const canTryGitHub = Boolean(rememberedGitHub);
  if (!canTryLocal && !canTryGitHub) return;

  setBusy(true, "Restoring session...");
  let githubErrorMessage = "";
  let localNeedsGesture = false;

  try {
    if (canTryGitHub) githubErrorMessage = await restoreGitHub(rememberedGitHub);
    if (canTryLocal) localNeedsGesture = await restoreLocalFolder(savedHandle);

    if (isGitHubActive() || isLocalActive()) {
      await loadAndSyncSources();
      renderGames();
    }

    reportRestoreIssues(githubErrorMessage, localNeedsGesture && Boolean(savedHandle));
  } catch (err) {
    await resetToLogin({ clearRemembered: false });
    setBanner(`Could not restore your session (${err.message}). Your saved sources were kept: reload to try again.`);
  } finally {
    setBusy(false);
  }
}
