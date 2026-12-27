import { IMAGES_DIR, SCREENSHOT_FILE_SUFFIX } from "../config/constants.js";

const MIME_BY_EXTENSION = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

const EXTENSION_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const DATA_URL_RE = /^data:([^;]+);base64,(.+)$/;

export function getImageExtension(file) {
  if (file?.type && EXTENSION_BY_MIME[file.type]) return EXTENSION_BY_MIME[file.type];
  const ext = (file?.name || "").split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
  return ext ? `.${ext}` : ".png";
}

export function getMimeFromName(name = "") {
  const ext = String(name).split(".").pop()?.toLowerCase() || "";
  return MIME_BY_EXTENSION[ext] || "application/octet-stream";
}

export function buildImageFileName(slug, extension) {
  const cleanExt = extension.startsWith(".") ? extension : `.${extension}`;
  return `${slug}${SCREENSHOT_FILE_SUFFIX}${cleanExt}`;
}

export function isManagedScreenshotName(fileName = "") {
  return fileName.replace(/\.[^.]*$/, "").endsWith(SCREENSHOT_FILE_SUFFIX);
}

export function buildImagePath(slug, extension) {
  return `${IMAGES_DIR}/${buildImageFileName(slug, extension)}`;
}

export function extractManagedImageName(imagePath = "") {
  const clean = String(imagePath || "").trim().replace(/^\.\//, "");
  const prefix = `${IMAGES_DIR}/`;
  if (!clean.startsWith(prefix)) return "";
  const fileName = clean.slice(prefix.length);
  if (!fileName || fileName.includes("/") || fileName.includes("..")) return "";
  return fileName;
}

export function isSafeImageUrl(url = "") {
  const clean = String(url || "").trim();
  if (!clean) return false;
  if (/^blob:/i.test(clean)) return true;
  if (/^https:\/\//i.test(clean)) return true;
  return SAFE_DATA_IMAGE_RE.test(clean);
}

export function isRemoteImageUrl(url = "") {
  return /^https:\/\//i.test(url) && isSafeImageUrl(url);
}

export function parseDataUrl(url = "") {
  const match = String(url).match(DATA_URL_RE);
  return match ? { mime: match[1], base64: match[2] } : null;
}

export function buildDataUrl(mime, base64) {
  return `data:${mime};base64,${base64}`;
}

export function collectManagedImageNames(games = []) {
  return Array.from(new Set(games.map((g) => extractManagedImageName(g.image)).filter(Boolean)));
}
