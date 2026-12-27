import { IMAGE_STATUS } from "../config/constants.js";
import { isConnected, state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { createElement } from "../dom/helpers.js";
import { normalizePlatform, sortGames } from "../models/game.js";
import { openScreenshotViewer } from "../ui/screenshot-viewer.js";
import { normalizeDate } from "../utils/date.js";
import { isSafeImageUrl } from "../utils/images.js";
import { openEditModal } from "./game-form.js";
import { isScreenshotWaiting, loadPendingScreenshots } from "./screenshot-loader.js";

const PLATFORM_CLASSES = {
  PC: "platform-pc",
  "Nintendo Switch": "platform-switch",
  "Nintendo Switch 2": "platform-switch",
  "Nintendo DS": "platform-nds",
  "Nintendo 3DS": "platform-3ds",
};

const FALLBACK_TITLE = "Untitled";
const cardsByItem = new Map();

function getPlatformPillClass(platform) {
  const modifier = PLATFORM_CLASSES[normalizePlatform(platform)];
  return modifier ? `meta-pill ${modifier}` : "meta-pill";
}

function getSafeScreenshotUrl(item) {
  return isSafeImageUrl(item.screenshotUrl) ? item.screenshotUrl : null;
}

function hasScreenshotBox(item) {
  return (
    isScreenshotWaiting(item) || item.imageStatus === IMAGE_STATUS.FAILED || Boolean(getSafeScreenshotUrl(item))
  );
}

function retryScreenshot(item) {
  item.imageStatus = IMAGE_STATUS.PENDING;
  refreshGameCard(item);
  loadPendingScreenshots(refreshGameCard);
}

function activateCard(item) {
  if (isScreenshotWaiting(item)) return;
  if (item.imageStatus === IMAGE_STATUS.FAILED) {
    retryScreenshot(item);
    return;
  }
  if (state.editMode) {
    openEditModal(item);
    return;
  }
  openScreenshotViewer(item);
}

function createMedia(item, title) {
  const media = createElement("div", { className: "screenshot-16x9" });
  const safeUrl = getSafeScreenshotUrl(item);
  if (safeUrl) {
    const image = document.createElement("img");
    image.src = safeUrl;
    image.alt = title;
    media.append(image);
  }
  return media;
}

function createMeta(platform, createdAt) {
  const meta = createElement("div", { className: "game-meta" });
  if (platform) {
    meta.append(createElement("span", { className: getPlatformPillClass(platform), text: platform }));
  }
  if (createdAt) {
    meta.append(createElement("span", { className: "meta-pill date-pill", text: createdAt }));
  }
  return meta;
}

function getCardAttributes(item, title) {
  const waiting = isScreenshotWaiting(item);
  const failed = item.imageStatus === IMAGE_STATUS.FAILED;
  if (!state.editMode && !hasScreenshotBox(item)) return {};

  let label = state.editMode ? `Edit ${title}` : `View ${title} screenshot`;
  if (waiting) label = `Loading screenshot of ${title}`;
  if (failed) label = `Retry loading screenshot of ${title}`;

  const attributes = { tabindex: "0", role: "button", "aria-label": label };
  if (waiting) {
    attributes["aria-disabled"] = "true";
    attributes["aria-busy"] = "true";
  }
  return attributes;
}

const CARD_ATTRIBUTE_NAMES = ["tabindex", "role", "aria-label", "aria-disabled", "aria-busy"];

function syncCard(card, item) {
  const title = item.data.title || FALLBACK_TITLE;

  for (const name of CARD_ATTRIBUTE_NAMES) card.removeAttribute(name);
  for (const [name, value] of Object.entries(getCardAttributes(item, title))) card.setAttribute(name, value);

  const currentMedia = card.querySelector(":scope > .screenshot-16x9");
  const wantsMedia = hasScreenshotBox(item);
  card.classList.toggle("text-only", !wantsMedia);

  if (wantsMedia && !currentMedia) {
    card.prepend(createMedia(item, title));
  } else if (!wantsMedia && currentMedia) {
    currentMedia.remove();
  } else if (currentMedia && !currentMedia.querySelector("img") && getSafeScreenshotUrl(item)) {
    currentMedia.replaceWith(createMedia(item, title));
  }
}

function createGameCard(item) {
  const title = item.data.title || FALLBACK_TITLE;
  const platform = normalizePlatform(item.data.platform);
  const createdAt = normalizeDate(item.data.createdAt) || "";

  const card = createElement("article", { className: "game-card" }, [
    createElement("h2", { className: "game-title", text: title }),
    createMeta(platform, createdAt),
  ]);
  syncCard(card, item);

  card.addEventListener("click", () => activateCard(item));
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activateCard(item);
    }
  });
  return card;
}

export function refreshGameCard(item) {
  const card = cardsByItem.get(item);
  if (card) syncCard(card, item);
}

function createEmptyState() {
  return createElement("div", { className: "empty-state" }, [
    "No completed games yet. Tap ",
    createElement("strong", { text: "+" }),
    " to add your first one.",
  ]);
}

export function renderGames() {
  cardsByItem.clear();

  if (!isConnected()) {
    dom.gamesTimeline.replaceChildren();
    return;
  }

  if (state.games.length === 0) {
    dom.gamesTimeline.replaceChildren(createEmptyState());
    return;
  }

  const items = sortGames(state.games);
  const cards = items.map((item) => {
    const card = createGameCard(item);
    cardsByItem.set(item, card);
    return card;
  });
  dom.gamesTimeline.replaceChildren(...cards);
  loadPendingScreenshots(refreshGameCard);
}
