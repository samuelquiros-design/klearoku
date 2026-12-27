import {
  ALLOWED_IMAGE_MIMES,
  FOLDER_PROBE_PREFIX,
  IMAGES_DIR,
  MAX_IMAGE_BYTES,
  NOTES_FILE,
} from "../config/constants.js";
import { state } from "../config/state.js";
import { getImageStatus } from "../models/game.js";
import { parseGamesMarkdown, serializeGamesMarkdown } from "../models/games-markdown.js";
import { getNowIsoUtc, normalizeIsoUtc } from "../utils/date.js";
import { extractManagedImageName, isRemoteImageUrl } from "../utils/images.js";
import { slugify } from "../utils/text.js";

export function supportsLocalFolders() {
  return "showDirectoryPicker" in window;
}

function isSafeFileName(fileName) {
  return Boolean(fileName) && !fileName.includes("/") && !fileName.includes("..");
}

export function getImageUrlKey(fileName) {
  return `${IMAGES_DIR}/${fileName}`;
}

export async function verifyFolderExists(handle) {
  const isDirectoryHandle =
    handle &&
    typeof handle.entries === "function" &&
    typeof handle.getDirectoryHandle === "function" &&
    typeof handle.getFileHandle === "function";
  if (!isDirectoryHandle) {
    throw new DOMException("Folder not found", "NotFoundError");
  }

  const probeName = `${FOLDER_PROBE_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 8)}__`;
  try {
    await handle.getDirectoryHandle(probeName, { create: false });
  } catch (err) {
    if (err?.name !== "NotFoundError") throw err;
    for await (const _entry of handle.entries()) {
      break;
    }
  }
  return true;
}

export async function ensureFolderPermission(handle, promptIfNeeded = false) {
  if (!handle) return false;
  const options = { mode: "readwrite" };
  const current = await handle.queryPermission(options);
  if (current === "granted") return true;
  if (promptIfNeeded && current === "prompt") {
    return (await handle.requestPermission(options)) === "granted";
  }
  return false;
}

async function getImagesDirectory(rootHandle, create = false) {
  try {
    return await rootHandle.getDirectoryHandle(IMAGES_DIR, { create });
  } catch (err) {
    if (!create && err.name === "NotFoundError") return null;
    throw err;
  }
}

export async function readLocalScreenshotFile(rootHandle, fileName) {
  if (!isSafeFileName(fileName)) return null;
  try {
    const directory = await getImagesDirectory(rootHandle, false);
    if (!directory) return null;
    const fileHandle = await directory.getFileHandle(fileName, { create: false });
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}

export async function writeLocalScreenshotFile(rootHandle, fileName, fileOrBlob) {
  const directory = await getImagesDirectory(rootHandle, true);
  const fileHandle = await directory.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(fileOrBlob);
  await writable.close();

  const file = await fileHandle.getFile();
  const key = getImageUrlKey(fileName);
  const previousUrl = state.imageObjectUrls.get(key);
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  const url = URL.createObjectURL(file);
  state.imageObjectUrls.set(key, url);
  return url;
}

export async function deleteLocalScreenshotFile(rootHandle, fileName) {
  if (!isSafeFileName(fileName)) return;
  try {
    const directory = await getImagesDirectory(rootHandle, false);
    if (!directory) return;
    await directory.removeEntry(fileName);
  } catch {
  }
}

export async function listLocalImageNames(rootHandle) {
  const directory = await getImagesDirectory(rootHandle, false);
  if (!directory) return [];
  const names = [];
  for await (const [name, handle] of directory.entries()) {
    if (handle.kind === "file") names.push(name);
  }
  return names;
}

export async function writeGamesToLocalFolder(rootHandle, games, updatedAt = getNowIsoUtc()) {
  const timestamp = normalizeIsoUtc(updatedAt) || getNowIsoUtc();
  const fileHandle = await rootHandle.getFileHandle(NOTES_FILE, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(serializeGamesMarkdown(games, timestamp));
  await writable.close();
  state.localUpdatedAt = timestamp;
  return timestamp;
}

async function resolveLocalScreenshotUrl(rootHandle, record) {
  if (isRemoteImageUrl(record.image)) return record.image;

  const fileName = extractManagedImageName(record.image);
  if (!fileName) return null;

  const file = await readLocalScreenshotFile(rootHandle, fileName);
  if (!file || !ALLOWED_IMAGE_MIMES.has(file.type) || file.size > MAX_IMAGE_BYTES) return null;

  const key = getImageUrlKey(fileName);
  if (!state.imageObjectUrls.has(key)) {
    state.imageObjectUrls.set(key, URL.createObjectURL(file));
  }
  return state.imageObjectUrls.get(key);
}

export async function fetchGamesFromLocalFolder(rootHandle) {
  await verifyFolderExists(rootHandle);

  let notesHandle;
  try {
    notesHandle = await rootHandle.getFileHandle(NOTES_FILE, { create: false });
  } catch (err) {
    if (err.name === "NotFoundError") {
      state.localUpdatedAt = "";
      return { items: [], updatedAt: "" };
    }
    throw err;
  }

  const markdown = await (await notesHandle.getFile()).text();
  const { games: records, updatedAt } = parseGamesMarkdown(markdown);
  state.localUpdatedAt = updatedAt;

  const items = [];
  for (let index = 0; index < records.length; index++) {
    const data = records[index];
    const screenshotUrl = await resolveLocalScreenshotUrl(rootHandle, data);
    items.push({
      id: `${index}-${slugify(data.title)}`,
      data,
      screenshotUrl,
      imageStatus: getImageStatus(screenshotUrl),
    });
  }

  return { items, updatedAt };
}

export function revokeImageObjectUrls(key = null) {
  for (const [cachedKey, url] of Array.from(state.imageObjectUrls.entries())) {
    if (!key || cachedKey === key) {
      URL.revokeObjectURL(url);
      state.imageObjectUrls.delete(cachedKey);
    }
  }
}
