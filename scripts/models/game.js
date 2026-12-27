import { IMAGE_STATUS, PLATFORMS } from "../config/constants.js";
import { getDateSortKey, normalizeDate } from "../utils/date.js";

export function normalizePlatform(raw = "") {
  const clean = String(raw || "").trim();
  return PLATFORMS.includes(clean) ? clean : "";
}

export function getImageStatus(screenshotUrl) {
  return screenshotUrl ? IMAGE_STATUS.LOADED : IMAGE_STATUS.NONE;
}

export function createGameRecord({ title, platform, createdAt, image = "" }) {
  return {
    title: String(title || "").trim(),
    platform: normalizePlatform(platform),
    createdAt: normalizeDate(createdAt) || "",
    image: String(image || "").trim(),
  };
}

export function sortGames(list = []) {
  return [...list].sort((a, b) => {
    const gameA = a?.data || a;
    const gameB = b?.data || b;
    const keyA = getDateSortKey(gameA?.createdAt);
    const keyB = getDateSortKey(gameB?.createdAt);
    if (keyA !== keyB) {
      if (!keyA) return 1;
      if (!keyB) return -1;
      return keyB.localeCompare(keyA);
    }
    return String(gameA?.title || "").localeCompare(String(gameB?.title || ""), "en", {
      sensitivity: "base",
    });
  });
}
