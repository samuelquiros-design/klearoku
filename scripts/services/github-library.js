import {
  ALLOWED_IMAGE_MIMES,
  IMAGE_STATUS,
  IMAGES_DIR,
  NOTES_FILE,
} from "../config/constants.js";
import { state } from "../config/state.js";
import { parseGamesMarkdown, serializeGamesMarkdown } from "../models/games-markdown.js";
import { base64ToUtf8, bytesToBase64, getGitBlobSha, utf8ToBase64 } from "../utils/encoding.js";
import { getNowIsoUtc, normalizeIsoUtc } from "../utils/date.js";
import {
  buildDataUrl,
  collectManagedImageNames,
  extractManagedImageName,
  getMimeFromName,
  isRemoteImageUrl,
  isSafeImageUrl,
} from "../utils/images.js";
import { slugify } from "../utils/text.js";
import {
  assertGithubRepoAccess,
  putGithubFile,
  requestGithubContents,
  requestGithubFileBytes,
  requestGithubFileSha,
} from "./github-api.js";

function isFileEntry(item) {
  return item.type === "file";
}

export async function listGitHubImages() {
  const directory = await requestGithubContents(IMAGES_DIR);
  if (!Array.isArray(directory)) return new Map();
  return new Map(directory.filter(isFileEntry).map((item) => [item.name, item]));
}

export async function saveGamesToGitHub(games, message, updatedAt = getNowIsoUtc()) {
  const timestamp = normalizeIsoUtc(updatedAt) || getNowIsoUtc();
  const content = utf8ToBase64(serializeGamesMarkdown(games, timestamp));
  const response = await putGithubFile(NOTES_FILE, content, message, state.notesFileSha);
  state.notesFileSha = response?.content?.sha || state.notesFileSha || null;
  state.githubUpdatedAt = timestamp;
  return { response, updatedAt: timestamp };
}

export async function readGitHubScreenshotBytes(fileName) {
  if (!fileName) return null;
  const bytes = await requestGithubFileBytes(`${IMAGES_DIR}/${fileName}`);
  return bytes ? { bytes, mime: getMimeFromName(fileName) } : null;
}

export async function fetchGitHubScreenshotUrl(fileName) {
  const screenshot = await readGitHubScreenshotBytes(fileName);
  if (!screenshot || !ALLOWED_IMAGE_MIMES.has(screenshot.mime)) return null;
  const candidate = buildDataUrl(screenshot.mime, bytesToBase64(screenshot.bytes));
  return isSafeImageUrl(candidate) ? candidate : null;
}

export async function writeGitHubScreenshotBytes(fileName, bytes, message, remoteSha = null) {
  if (remoteSha && remoteSha === (await getGitBlobSha(bytes))) return;
  const path = `${IMAGES_DIR}/${fileName}`;
  const existingSha = remoteSha || (await requestGithubFileSha(path));
  await putGithubFile(path, bytesToBase64(bytes), message, existingSha);
}

export async function collectGitHubFolderEntries(
  folderName,
  games = [],
  updatedAt = state.githubUpdatedAt || getNowIsoUtc()
) {
  const entries = [
    {
      name: `${folderName}/${NOTES_FILE}`,
      data: new TextEncoder().encode(serializeGamesMarkdown(games, updatedAt)),
    },
  ];

  const neededNames = collectManagedImageNames(games);
  if (neededNames.length === 0) return entries;

  const remoteImages = await listGitHubImages();
  for (const fileName of neededNames) {
    const meta = remoteImages.get(fileName);
    if (!meta?.path) continue;
    const bytes = await requestGithubFileBytes(meta.path);
    if (bytes) entries.push({ name: `${folderName}/${IMAGES_DIR}/${fileName}`, data: bytes });
  }

  return entries;
}

function describeScreenshot(record, remoteImages) {
  const fileName = extractManagedImageName(record.image);

  if (fileName && remoteImages.has(fileName)) {
    const meta = remoteImages.get(fileName);
    return { screenshotUrl: null, imageName: meta.name, imageSha: meta.sha, imageStatus: IMAGE_STATUS.PENDING };
  }

  if (isRemoteImageUrl(record.image)) {
    return { screenshotUrl: record.image, imageName: "", imageSha: null, imageStatus: IMAGE_STATUS.LOADED };
  }

  return { screenshotUrl: null, imageName: "", imageSha: null, imageStatus: IMAGE_STATUS.NONE };
}

export async function fetchGamesFromGitHub() {
  const notesFile = await requestGithubContents(NOTES_FILE);
  if (!notesFile?.content) {
    await assertGithubRepoAccess();
    state.notesFileSha = null;
    state.githubUpdatedAt = "";
    return { items: [], updatedAt: "" };
  }

  state.notesFileSha = notesFile.sha || null;
  const { games: records, updatedAt } = parseGamesMarkdown(base64ToUtf8(notesFile.content));
  state.githubUpdatedAt = updatedAt;

  const remoteImages =
    collectManagedImageNames(records).length > 0 ? await listGitHubImages() : new Map();

  const items = records.map((data, index) => ({
    id: `${index}-${slugify(data.title)}`,
    data,
    ...describeScreenshot(data, remoteImages),
  }));

  return { items, updatedAt };
}
