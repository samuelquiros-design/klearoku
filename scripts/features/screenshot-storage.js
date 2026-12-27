import { IMAGES_DIR } from "../config/constants.js";
import { isGitHubActive, isLocalActive, state } from "../config/state.js";
import { deleteGithubFile, putGithubFile, requestGithubFileSha } from "../services/github-api.js";
import {
  deleteLocalScreenshotFile,
  getImageUrlKey,
  readLocalScreenshotFile,
  revokeImageObjectUrls,
  writeLocalScreenshotFile,
} from "../services/local-library.js";
import { base64ToBytes, fileToBase64 } from "../utils/encoding.js";
import {
  buildDataUrl,
  buildImagePath,
  getImageExtension,
  getMimeFromName,
  parseDataUrl,
} from "../utils/images.js";

export async function readSourceScreenshotBytes(existingItem, oldName) {
  const { file, removeScreenshot } = state.draft;
  if (file) {
    return {
      ext: getImageExtension(file),
      mime: file.type || getMimeFromName(file.name),
      bytes: new Uint8Array(await file.arrayBuffer()),
    };
  }

  if (!existingItem || removeScreenshot || !oldName) return null;

  const ext = `.${oldName.split(".").pop()}`;
  const mime = getMimeFromName(oldName);

  if (isLocalActive()) {
    const localFile = await readLocalScreenshotFile(state.localHandle, oldName);
    if (localFile) {
      return {
        ext,
        mime: localFile.type || mime,
        bytes: new Uint8Array(await localFile.arrayBuffer()),
      };
    }
  }

  if (isGitHubActive() && existingItem.screenshotUrl) {
    const dataUrl = parseDataUrl(existingItem.screenshotUrl);
    if (dataUrl) {
      return { ext, mime: dataUrl.mime || mime, bytes: base64ToBytes(dataUrl.base64) };
    }
  }

  return null;
}

export async function deleteGitHubScreenshot(fileName, knownSha, commitMessage) {
  const path = `${IMAGES_DIR}/${fileName}`;
  const sha = knownSha || (await requestGithubFileSha(path));
  if (sha) await deleteGithubFile(path, sha, commitMessage);
}

export async function storeScreenshot({ screenshotPayload, slug, newName, oldName, existingItem, commitMessage }) {
  let screenshotUrl = null;
  let imageSha = existingItem?.imageSha || null;

  if (isLocalActive()) {
    const blob = new Blob([screenshotPayload.bytes], { type: screenshotPayload.mime });
    screenshotUrl = await writeLocalScreenshotFile(state.localHandle, newName, blob);
  }

  if (isGitHubActive()) {
    const base64 = await fileToBase64(new Blob([screenshotPayload.bytes], { type: screenshotPayload.mime }));
    const path = buildImagePath(slug, screenshotPayload.ext);
    const existingSha =
      oldName === newName ? existingItem?.imageSha || (await requestGithubFileSha(path)) : null;
    const response = await putGithubFile(
      path,
      base64,
      commitMessage,
      existingSha
    );
    imageSha = response?.content?.sha || null;
    if (!screenshotUrl) screenshotUrl = buildDataUrl(screenshotPayload.mime, base64);
  }

  return { screenshotUrl, imageSha };
}

export async function removeReplacedLocalScreenshot(oldName) {
  await deleteLocalScreenshotFile(state.localHandle, oldName);
  revokeImageObjectUrls(getImageUrlKey(oldName));
}

export async function removeReplacedGitHubScreenshot(oldName, existingItem, commitMessage) {
  const knownSha = oldName === existingItem?.imageName ? existingItem.imageSha : null;
  try {
    await deleteGitHubScreenshot(oldName, knownSha, commitMessage);
  } catch (err) {
    console.warn("Could not delete the replaced screenshot:", err);
  }
}
