export const state = {
  github: null,
  notesFileSha: null,
  githubUpdatedAt: "",
  localHandle: null,
  localUpdatedAt: "",
  savedFolderHandle: null,
  pendingFolderHandle: null,
  rememberGithubDraft: false,
  rememberLocalDraft: false,
  autoSync: true,
  games: [],
  imageObjectUrls: new Map(),
  busy: false,
  menuOpen: false,
  editMode: false,
  editingId: null,
  draft: null,
  confirmResolver: null,
  screenshotTiltCleanup: null,
};

export function isGitHubActive() {
  return Boolean(state.github);
}

export function isLocalActive() {
  return Boolean(state.localHandle);
}

export function isConnected() {
  return isGitHubActive() || isLocalActive();
}
