import { IMAGE_STATUS, MAX_CONCURRENT_SCREENSHOT_LOADS } from "../config/constants.js";
import { state } from "../config/state.js";
import { setBanner } from "../dom/helpers.js";
import { fetchGitHubScreenshotUrl } from "../services/github-library.js";

let activeLoaders = 0;

export function isScreenshotWaiting(item) {
  return item.imageStatus === IMAGE_STATUS.PENDING || item.imageStatus === IMAGE_STATUS.LOADING;
}

function isPending(item) {
  return item.imageStatus === IMAGE_STATUS.PENDING;
}

async function loadScreenshot(item, onItemUpdated) {
  try {
    const url = await fetchGitHubScreenshotUrl(item.imageName);
    if (!state.games.includes(item)) return;
    item.screenshotUrl = url;
    item.imageStatus = url ? IMAGE_STATUS.LOADED : IMAGE_STATUS.NONE;
  } catch (err) {
    if (!state.games.includes(item)) return;
    item.imageStatus = IMAGE_STATUS.FAILED;
    setBanner(`Could not load the screenshot of "${item.data.title}" (${err.message}). Tap its card to retry.`);
  }
  onItemUpdated(item);
}

async function runLoader(session, onItemUpdated) {
  try {
    while (state.github === session) {
      const item = state.games.find(isPending);
      if (!item) return;
      item.imageStatus = IMAGE_STATUS.LOADING;
      await loadScreenshot(item, onItemUpdated);
    }
  } finally {
    activeLoaders--;
  }
}

export function loadPendingScreenshots(onItemUpdated) {
  const session = state.github;
  if (!session) return;
  while (activeLoaders < MAX_CONCURRENT_SCREENSHOT_LOADS && state.games.some(isPending)) {
    activeLoaders++;
    runLoader(session, onItemUpdated);
  }
}
