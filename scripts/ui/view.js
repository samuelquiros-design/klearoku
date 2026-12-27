import { state, isConnected, isGitHubActive, isLocalActive } from "../config/state.js";
import { dom, formFields } from "../dom/elements.js";
import { setError } from "../dom/helpers.js";
import { supportsLocalFolders } from "../services/local-library.js";
import { updateSourceBadges } from "./source-badges.js";

const BUSY_DEFAULT_LABEL = "Saving...";

// ---- Modal layers ------------------------------------------------------

function getModalLayers() {
  return [dom.gameModal, dom.confirmModal, dom.screenshotViewerModal, dom.busyOverlay];
}

const focusBeforeLayer = new Map();
let focusReturnCandidates = [];

function canReceiveFocus(element) {
  return (
    element !== document.body &&
    element.isConnected &&
    !element.disabled &&
    !element.closest("[inert], [hidden]")
  );
}

function returnFocus(hasOpenLayer) {
  const target = focusReturnCandidates.findLast(canReceiveFocus);
  if (target) {
    target.focus();
    focusReturnCandidates = [];
  } else if (!hasOpenLayer) {
    focusReturnCandidates = [];
  }
}

export function syncModalLayers() {
  const layers = getModalLayers();
  const visibleLayers = layers.filter((layer) => !layer.hidden);
  const topIndex = layers.indexOf(visibleLayers.at(-1));

  for (const layer of visibleLayers) {
    if (!focusBeforeLayer.has(layer)) focusBeforeLayer.set(layer, document.activeElement);
  }
  for (const layer of layers) {
    if (!layer.hidden || !focusBeforeLayer.has(layer)) continue;
    focusReturnCandidates.push(focusBeforeLayer.get(layer));
    focusBeforeLayer.delete(layer);
  }

  document.body.classList.toggle("modal-open", visibleLayers.length > 0);
  dom.pageHeader.inert = visibleLayers.length > 0;
  dom.pageMain.inert = visibleLayers.length > 0;
  layers.forEach((layer, index) => {
    layer.inert = !layer.hidden && index < topIndex;
  });

  returnFocus(visibleLayers.length > 0);
}

// ---- Icon toggles -------------------------------------------------------

function swapIcon(iconElement, activeClass, inactiveClass, active) {
  if (!iconElement) return;
  iconElement.classList.toggle(activeClass, Boolean(active));
  iconElement.classList.toggle(inactiveClass, !active);
}

function setModeFabIcon(editing) {
  swapIcon(dom.modeToggleFab.querySelector(".fab-icon"), "icon-save", "icon-edit", editing);
}

function setMenuFabIcon(open) {
  swapIcon(dom.menuFab.querySelector(".fab-icon"), "icon-close", "icon-menu", open);
}

function setAutoSyncIcon(enabled) {
  swapIcon(dom.autoSyncToggle.querySelector(".btn-icon"), "icon-sync-on", "icon-sync-off", enabled);
}

// ---- Menu and busy overlay ---------------------------------------------

export function setMenuOpen(open) {
  state.menuOpen = Boolean(open && isConnected() && !state.busy);
  dom.sourceMenu.hidden = !state.menuOpen;
  dom.menuFab.setAttribute("aria-expanded", String(state.menuOpen));
  setMenuFabIcon(state.menuOpen);
  if (!state.menuOpen) setError(dom.menuError, "");
}

export function setBusy(active, label = BUSY_DEFAULT_LABEL) {
  state.busy = active;
  if (active) setMenuOpen(false);
  dom.busyLabel.textContent = label;
  dom.busyOverlay.hidden = !active;
  updateUi();
  syncModalLayers();
}

// ---- Full UI synchronization -------------------------------------------

export function syncLocalFolderInput() {
  const activeHandle = state.pendingFolderHandle || state.localHandle || state.savedFolderHandle;
  const folderName = activeHandle?.name || "";
  dom.localFolderInput.value = folderName;
  dom.menuLocalFolderInput.value = folderName;
}

function updateVisibility(connected) {
  dom.connectSection.hidden = connected;
  dom.gamesSection.hidden = !connected;
  dom.modeToggleFab.hidden = !connected;
  dom.addGameFab.hidden = !connected;
  dom.menuFab.hidden = !connected;
}

function updateModeFab() {
  setModeFabIcon(state.editMode);
  dom.modeToggleFab.setAttribute("aria-pressed", String(state.editMode));
}

function updatePreferenceControls() {
  dom.rememberGithubConnectCheckbox.checked = Boolean(state.rememberGithubDraft);
  dom.rememberGithubMenuCheckbox.checked = Boolean(state.rememberGithubDraft);
  dom.rememberLocalConnectCheckbox.checked = Boolean(state.rememberLocalDraft);
  dom.rememberLocalMenuCheckbox.checked = Boolean(state.rememberLocalDraft);
  dom.autoSyncToggle.setAttribute("aria-checked", String(state.autoSync));
  setAutoSyncIcon(state.autoSync);
}

function updateSourceControls(githubActive, localActive, supportsFileSystem) {
  dom.menuGithubConnect.hidden = githubActive;

  if (localActive) {
    dom.menuLocalConnect.hidden = true;
  } else {
    dom.menuLocalConnect.hidden = !supportsFileSystem;
  }
}

function updateDisabledStates(connected, githubActive, localActive) {
  const busy = state.busy;

  dom.modeToggleFab.disabled = !connected || busy;
  dom.addGameFab.disabled = !connected || busy;
  dom.menuFab.disabled = !connected || busy;
  dom.autoSyncToggle.disabled = !connected || busy;
  dom.downloadBackupButton.disabled = !githubActive || busy;
  dom.disconnectButton.disabled = !connected || busy;
  dom.disconnectGithubButton.disabled = !githubActive || busy;
  dom.disconnectLocalButton.disabled = !localActive || busy;
  dom.menuConnectGithubButton.disabled = githubActive || busy;
  dom.rememberGithubMenuCheckbox.disabled = githubActive || busy;
  dom.menuLocalFolderInput.disabled = localActive || busy;
  dom.menuAddLocalButton.disabled = localActive || busy;
  dom.rememberLocalMenuCheckbox.disabled = localActive || busy;
  dom.menuRepoInput.disabled = githubActive || busy;
  dom.menuTokenInput.disabled = githubActive || busy;

  const connectControls = [
    dom.repoInput,
    dom.tokenInput,
    dom.rememberGithubConnectCheckbox,
    dom.connectGithubButton,
    dom.localFolderInput,
    dom.rememberLocalConnectCheckbox,
    dom.pickFolderButton,
  ];
  for (const control of connectControls) control.disabled = busy;

  const lockModal = busy || !connected;
  const modalControls = [
    dom.saveGameButton,
    dom.cancelModalButton,
    dom.deleteGameButton,
    ...formFields,
  ];
  for (const control of modalControls) control.disabled = lockModal;
  for (const button of dom.screenshotPreview.querySelectorAll("button")) button.disabled = lockModal;
}

export function updateUi() {
  const connected = isConnected();
  const githubActive = isGitHubActive();
  const localActive = isLocalActive();
  const supportsFileSystem = supportsLocalFolders();

  syncLocalFolderInput();
  updateVisibility(connected);
  if (!connected || state.busy) setMenuOpen(false);
  setMenuFabIcon(state.menuOpen);
  updateModeFab();
  updatePreferenceControls();
  updateSourceControls(githubActive, localActive, supportsFileSystem);
  updateSourceBadges(githubActive, localActive);
  updateDisabledStates(connected, githubActive, localActive);
}
