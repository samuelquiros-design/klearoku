import { BACKUP_FOLDER_PREFIX, OBJECT_URL_REVOKE_DELAY_MS } from "../config/constants.js";
import { isGitHubActive, state } from "../config/state.js";
import { setBanner } from "../dom/helpers.js";
import { collectGitHubFolderEntries } from "../services/github-library.js";
import { buildZipBlob } from "../services/zip.js";
import { setBusy, setMenuOpen } from "../ui/view.js";
import { formatCompactTimestamp, getNowIsoUtc } from "../utils/date.js";

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_REVOKE_DELAY_MS);
}

export async function handleDownloadBackup() {
  if (!isGitHubActive() || state.busy) return;
  setMenuOpen(false);
  setBanner("");
  setBusy(true, "Preparing ZIP...");
  try {
    const folderName = `${BACKUP_FOLDER_PREFIX}-${formatCompactTimestamp()}`;
    const entries = await collectGitHubFolderEntries(
      folderName,
      state.games.map((game) => game.data),
      state.githubUpdatedAt || getNowIsoUtc()
    );
    downloadBlob(buildZipBlob(entries), `${folderName}.zip`);
    setBanner(`Downloaded ${folderName}.zip. Extract ${folderName} to use it as a local folder.`);
  } catch (err) {
    setBanner(`Could not download ZIP: ${err.message}`);
  } finally {
    setBusy(false);
  }
}
