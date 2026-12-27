import { state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { createElement, setError } from "../dom/helpers.js";
import { updateUi } from "../ui/view.js";
import { isSafeImageUrl } from "../utils/images.js";

export function releaseDraftPreviewUrl() {
  if (!state.draft?.tempUrl) return;
  URL.revokeObjectURL(state.draft.tempUrl);
  delete state.draft.tempUrl;
}

function triggerImagePick() {
  if (state.busy) return;
  setError(dom.modalError, "");
  dom.imagePicker.click();
}

function createIcon(iconClass, sizeClass) {
  return createElement("span", {
    className: `icon-mask ${iconClass} ${sizeClass}`,
    attributes: { "aria-hidden": "true" },
  });
}

function createCornerButton({ variantClass, positionClass, iconClass, label }) {
  return createElement(
    "button",
    {
      className: `${variantClass} screenshot-corner-btn ${positionClass}`,
      attributes: { type: "button", "aria-label": label, title: label },
    },
    [createIcon(iconClass, "screenshot-corner-icon")]
  );
}

function discardDraftScreenshot() {
  if (state.busy) return;
  setError(dom.modalError, "");
  releaseDraftPreviewUrl();
  state.draft.file = null;
  state.draft.removeScreenshot = true;
  state.draft.screenshotUrl = null;
  renderDraftScreenshot();
}

function renderEmptyDraftScreenshot() {
  dom.screenshotPreview.classList.add("screenshot-empty");
  dom.screenshotPreview.replaceChildren(
    createElement("button", { className: "screenshot-empty-prompt", attributes: { type: "button" } }, [
      createIcon("icon-add", "screenshot-empty-icon"),
      createElement("span", { text: "Add screenshot" }),
    ])
  );
  dom.screenshotPreview.onclick = () => triggerImagePick();
}

function renderFilledDraftScreenshot(safeUrl) {
  dom.screenshotPreview.classList.remove("screenshot-empty");
  dom.screenshotPreview.onclick = null;

  const image = document.createElement("img");
  image.src = safeUrl;
  image.alt = state.draft.title || "Screenshot";

  const deleteButton = createCornerButton({
    variantClass: "danger",
    positionClass: "screenshot-delete-btn",
    iconClass: "icon-delete",
    label: "Remove screenshot",
  });
  const editButton = createCornerButton({
    variantClass: "secondary",
    positionClass: "screenshot-edit-btn",
    iconClass: "icon-edit",
    label: "Change screenshot",
  });

  editButton.addEventListener("click", (event) => {
    event.stopPropagation();
    triggerImagePick();
  });
  deleteButton.addEventListener("click", (event) => {
    event.stopPropagation();
    discardDraftScreenshot();
  });

  dom.screenshotPreview.replaceChildren(image, deleteButton, editButton);
}

export function renderDraftScreenshot() {
  if (!state.draft) return;
  const safeUrl = isSafeImageUrl(state.draft.screenshotUrl) ? state.draft.screenshotUrl : null;

  if (safeUrl) {
    renderFilledDraftScreenshot(safeUrl);
  } else {
    renderEmptyDraftScreenshot();
  }
  updateUi();
}
