import { state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { isSafeImageUrl } from "../utils/images.js";
import { enableScreenshotTilt } from "./screenshot-tilt.js";
import { setMenuOpen, syncModalLayers } from "./view.js";

function stopTilt() {
  state.screenshotTiltCleanup?.();
  state.screenshotTiltCleanup = null;
}

export function openScreenshotViewer(item) {
  const safeUrl = isSafeImageUrl(item?.screenshotUrl) ? item.screenshotUrl : null;
  if (!safeUrl) return;
  setMenuOpen(false);
  dom.screenshotViewerImg.src = safeUrl;
  dom.screenshotViewerImg.alt = item.data?.title || "Screenshot";
  dom.screenshotViewerModal.hidden = false;
  syncModalLayers();
  dom.screenshotViewerModal.focus();
  stopTilt();
  state.screenshotTiltCleanup = enableScreenshotTilt(dom.screenshotViewerModal, dom.screenshotViewerCard);
}

export function closeScreenshotViewer() {
  if (dom.screenshotViewerModal.hidden) return;
  stopTilt();
  dom.screenshotViewerModal.hidden = true;
  dom.screenshotViewerImg.src = "";
  dom.screenshotViewerImg.alt = "";
  syncModalLayers();
}
