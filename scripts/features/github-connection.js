import { ERROR_TARGET } from "../config/constants.js";
import { isGitHubActive, isLocalActive, state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { setBanner, setError, setFieldInvalid } from "../dom/helpers.js";
import { sortGames } from "../models/game.js";
import {
  clearRememberedGitHubSession,
  parseRepoSlug,
  saveRememberedGitHubSession,
  saveSlug,
} from "../services/github-session.js";
import { fetchGamesFromLocalFolder, revokeImageObjectUrls } from "../services/local-library.js";
import { setBusy, setMenuOpen, updateUi } from "../ui/view.js";
import { normalizeIsoUtc } from "../utils/date.js";
import { renderGames } from "./games-list.js";
import { clearLoginErrors, disconnectGitHubState, resetToLogin } from "./session.js";
import { loadAndSyncSources } from "./sync.js";

function getGitHubErrorElement(target) {
  return target === ERROR_TARGET.MENU ? dom.menuError : dom.connectError;
}

function validateGitHubInput(rawRepo, rawToken, errorTarget) {
  const isMenu = errorTarget === ERROR_TARGET.MENU;
  const errorElement = getGitHubErrorElement(errorTarget);
  const parsed = parseRepoSlug(rawRepo);
  const token = String(rawToken || "").trim();

  if (!parsed) {
    setFieldInvalid(isMenu ? dom.menuRepoInput : dom.repoInput, true);
    setError(errorElement, 'Use "owner/repo" or the GitHub repository URL.');
    return null;
  }
  if (!token) {
    setFieldInvalid(isMenu ? dom.menuTokenInput : dom.tokenInput, true);
    setError(errorElement, "Enter a GitHub access token.");
    return null;
  }
  return { parsed, token };
}

function rememberGitHubConnection(parsed) {
  saveSlug(parsed.slug);
  if (state.rememberGithubDraft) {
    saveRememberedGitHubSession(state.github);
  } else {
    clearRememberedGitHubSession();
  }
  dom.repoInput.value = parsed.slug;
  dom.menuRepoInput.value = parsed.slug;
  dom.tokenInput.value = "";
  dom.menuTokenInput.value = "";
}

export async function connectGitHubSession(rawRepo, rawToken, { errorTarget = ERROR_TARGET.CONNECT } = {}) {
  const errorElement = getGitHubErrorElement(errorTarget);
  setError(errorElement, "");

  const input = validateGitHubInput(rawRepo, rawToken, errorTarget);
  if (!input) return false;
  const { parsed, token } = input;

  const previous = {
    github: state.github,
    notesFileSha: state.notesFileSha,
    githubUpdatedAt: state.githubUpdatedAt,
  };

  state.github = { owner: parsed.owner, repo: parsed.repo, token };
  state.notesFileSha = null;
  state.githubUpdatedAt = "";
  setBusy(true, "Connecting to GitHub...");

  try {
    await loadAndSyncSources();
    rememberGitHubConnection(parsed);
    clearLoginErrors();
    updateUi();
    renderGames();
    return true;
  } catch (err) {
    Object.assign(state, previous);
    setError(errorElement, `Connection failed: ${err.message}`);
    updateUi();
    return false;
  } finally {
    setBusy(false);
  }
}

export async function disconnectGitHubSource() {
  if (state.busy || !isGitHubActive()) return;
  disconnectGitHubState({ clearRemembered: true });
  setMenuOpen(false);

  if (!isLocalActive()) {
    await resetToLogin({ clearRemembered: false });
    return;
  }

  setBusy(true, "Loading local folder...");
  try {
    revokeImageObjectUrls();
    const result = await fetchGamesFromLocalFolder(state.localHandle);
    state.localUpdatedAt = normalizeIsoUtc(result.updatedAt);
    state.games = sortGames(result.items);
    updateUi();
    renderGames();
  } catch (err) {
    setBanner(`Could not load local folder: ${err.message}`);
  } finally {
    setBusy(false);
  }
}
