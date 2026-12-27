import {
  ERROR_TARGET,
  CONFIRM_CHOICE,
} from "../config/constants.js";
import { isConnected, isGitHubActive, isLocalActive, state } from "../config/state.js";
import { dom, formFields } from "../dom/elements.js";
import { setBanner, setError, setFieldInvalid } from "../dom/helpers.js";
import { handleDownloadBackup } from "../features/backup.js";
import { connectGitHubSession, disconnectGitHubSource } from "../features/github-connection.js";
import {
  activateSelectedLocalFolder,
  chooseLocalFolder,
  disconnectLocalSource,
} from "../features/local-connection.js";
import {
  handleImageSelected,
  openCreateModal,
  requestCloseModal,
} from "../features/game-form.js";
import { handleDeleteGame, handleSaveForm } from "../features/game-persistence.js";
import { renderGames } from "../features/games-list.js";
import {
  resetToLogin,
  setRememberGithubDraft,
  setRememberLocalDraft,
} from "../features/session.js";
import { handleAutoSyncToggle } from "../features/sync.js";
import { closeConfirm } from "../ui/confirm-dialog.js";
import { wasPickerJustClosed } from "../ui/picker-base.js";
import { closeScreenshotViewer } from "../ui/screenshot-viewer.js";
import { setMenuOpen, updateUi } from "../ui/view.js";

// ---- "Remember source" checkboxes ----------------------------------------

function bindRememberCheckboxes() {
  const sources = [
    {
      checkboxes: [dom.rememberGithubConnectCheckbox, dom.rememberGithubMenuCheckbox],
      setDraft: setRememberGithubDraft,
      isActive: isGitHubActive,
    },
    {
      checkboxes: [dom.rememberLocalConnectCheckbox, dom.rememberLocalMenuCheckbox],
      setDraft: setRememberLocalDraft,
      isActive: isLocalActive,
    },
  ];

  for (const { checkboxes, setDraft, isActive } of sources) {
    for (const checkbox of checkboxes) {
      checkbox.addEventListener("change", () => {
        if (state.busy || isActive()) return;
        setDraft(checkbox.checked);
        updateUi();
      });
    }
  }
}

// ---- GitHub connection ---------------------------------------------------

function bindGitHubEvents() {
  dom.connectForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.busy) return;
    setBanner("");
    setFieldInvalid(dom.repoInput, false);
    setFieldInvalid(dom.tokenInput, false);
    await connectGitHubSession(dom.repoInput.value, dom.tokenInput.value, { errorTarget: ERROR_TARGET.CONNECT });
  });

  dom.menuConnectGithubButton.addEventListener("click", async () => {
    if (state.busy || isGitHubActive()) return;
    setBanner("");
    await connectGitHubSession(dom.menuRepoInput.value, dom.menuTokenInput.value, { errorTarget: ERROR_TARGET.MENU });
  });

  dom.disconnectGithubButton.addEventListener("click", disconnectGitHubSource);

  const bindClearOnInput = (inputs, errorElement) => {
    for (const input of inputs) {
      input.addEventListener("input", () => {
        setFieldInvalid(input, false);
        setError(errorElement, "");
      });
    }
  };
  bindClearOnInput([dom.repoInput, dom.tokenInput], dom.connectError);
  bindClearOnInput([dom.menuRepoInput, dom.menuTokenInput], dom.menuError);
}

// ---- Local folder --------------------------------------------------------

function bindLocalFolderEvents() {
  const folderInputs = [
    [dom.localFolderInput, ERROR_TARGET.LOCAL],
    [dom.menuLocalFolderInput, ERROR_TARGET.MENU],
  ];
  for (const [input, errorTarget] of folderInputs) {
    input.addEventListener("click", () => chooseLocalFolder({ errorTarget }));
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!event.repeat) chooseLocalFolder({ errorTarget });
    });
  }

  dom.pickFolderButton.addEventListener("click", async () => {
    if (state.busy) return;
    await activateSelectedLocalFolder(ERROR_TARGET.LOCAL);
  });
  dom.menuAddLocalButton.addEventListener("click", async () => {
    if (state.busy || isLocalActive()) return;
    await activateSelectedLocalFolder(ERROR_TARGET.MENU);
  });

  dom.disconnectLocalButton.addEventListener("click", disconnectLocalSource);
}

// ---- Source menu and floating buttons -----------------------------------

function bindMenuEvents() {
  dom.menuFab.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!isConnected() || state.busy) return;
    setMenuOpen(!state.menuOpen);
  });

  dom.sourceMenu.addEventListener("click", (event) => event.stopPropagation());

  document.addEventListener("click", () => {
    if (state.menuOpen) setMenuOpen(false);
  });

  dom.autoSyncToggle.addEventListener("click", handleAutoSyncToggle);
  dom.downloadBackupButton.addEventListener("click", handleDownloadBackup);

  dom.disconnectButton.addEventListener("click", async () => {
    if (state.busy) return;
    await resetToLogin({ clearRemembered: true });
  });

  dom.modeToggleFab.addEventListener("click", () => {
    if (!isConnected() || state.busy) return;
    setMenuOpen(false);
    state.editMode = !state.editMode;
    updateUi();
    renderGames();
  });

  dom.dismissBannerButton.addEventListener("click", () => setBanner(""));
}

// ---- Game modal and overlays --------------------------------------------

function bindModalEvents() {
  dom.screenshotViewerModal.addEventListener("click", closeScreenshotViewer);
  dom.addGameFab.addEventListener("click", openCreateModal);

  dom.gameForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await handleSaveForm();
  });
  dom.deleteGameButton.addEventListener("click", handleDeleteGame);
  dom.cancelModalButton.addEventListener("click", requestCloseModal);

  dom.gameModal.addEventListener("click", (event) => {
    if (event.target === dom.gameModal && !wasPickerJustClosed()) requestCloseModal();
  });
  dom.confirmModal.addEventListener("click", (event) => {
    if (event.target === dom.confirmModal && !state.busy) closeConfirm(CONFIRM_CHOICE.CANCEL);
  });

  for (const input of formFields) {
    input.addEventListener("input", () => {
      setFieldInvalid(input, false);
      setError(dom.modalError, "");
    });
    input.addEventListener("change", () => setFieldInvalid(input, false));
  }

  dom.imagePicker.addEventListener("change", handleImageSelected);
}

function handleEscapeKey(event) {
  if (event.key !== "Escape") return;
  if (!dom.screenshotViewerModal.hidden) {
    closeScreenshotViewer();
  } else if (!dom.confirmModal.hidden && !state.busy) {
    closeConfirm(CONFIRM_CHOICE.CANCEL);
  } else if (!dom.gameModal.hidden && !state.busy) {
    requestCloseModal();
  } else if (state.menuOpen && !state.busy) {
    setMenuOpen(false);
  }
}

export function bindEvents() {
  bindRememberCheckboxes();
  bindGitHubEvents();
  bindLocalFolderEvents();
  bindMenuEvents();
  bindModalEvents();
  document.addEventListener("keydown", handleEscapeKey);
}
