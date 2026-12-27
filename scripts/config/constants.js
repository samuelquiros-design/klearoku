export const PLATFORMS = [
  "PC",
  "Nintendo Switch 2",
  "Nintendo Switch",
  "Nintendo 3DS",
  "Nintendo DS",
];

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const BYTES_PER_MEGABYTE = 1024 * 1024;
export const MAX_IMAGE_BYTES = 8 * BYTES_PER_MEGABYTE;

export const SLUG_STORAGE_KEY = "klearoku_repo_slug";
export const AUTO_SYNC_STORAGE_KEY = "klearoku_auto_sync";
export const GITHUB_SESSION_STORAGE_KEY = "klearoku_github_session";
export const LOCAL_SESSION_STORAGE_KEY = "klearoku_local_session";

export const DB_NAME = "klearoku_db";
export const DB_VERSION = 1;
export const STORE_NAME = "handles";
export const ROOT_HANDLE_KEY = "root_folder";

export const NOTES_FILE = "klearoku.md";
export const IMAGES_DIR = "images";
export const SCREENSHOT_FILE_SUFFIX = "_screenshot";

export const IMAGE_STATUS = Object.freeze({
  NONE: "none",
  PENDING: "pending",
  LOADING: "loading",
  LOADED: "loaded",
  FAILED: "failed",
});
export const MAX_CONCURRENT_SCREENSHOT_LOADS = 4;

export const PICKER_TYPEAHEAD_RESET_MS = 700;
export const PICKER_CLOSE_CLICK_GUARD_MS = 100;
export const CALENDAR_LOCALE = "en-GB";
export const CALENDAR_FIRST_WEEKDAY = 1;

export const GITHUB_API_BASE_URL = "https://api.github.com";
export const GITHUB_API_VERSION = "2022-11-28";
export const GITHUB_JSON_MEDIA_TYPE = "application/vnd.github+json";
export const GITHUB_RAW_MEDIA_TYPE = "application/vnd.github.raw+json";
export const GITHUB_OBJECT_MEDIA_TYPE = "application/vnd.github.object";
export const HTTP_UNAUTHORIZED = 401;
export const HTTP_NOT_FOUND = 404;

export const BASE64_CHUNK_SIZE = 0x8000;
export const FOLDER_PROBE_PREFIX = "__klearoku_probe_";
export const BACKUP_FOLDER_PREFIX = "klearoku";
export const OBJECT_URL_REVOKE_DELAY_MS = 1000;

export const ERROR_TARGET = Object.freeze({
  CONNECT: "connect",
  LOCAL: "local",
  MENU: "menu",
});

export const CONFIRM_CHOICE = Object.freeze({
  CANCEL: "cancel",
  DELETE: "delete",
  DISCARD: "discard",
  STAY: "stay",
  OK: "ok",
});

export const SOURCE = Object.freeze({ GITHUB: "github", LOCAL: "local" });

export const LOCAL_FOLDER_MISSING_MESSAGE = "The local folder no longer exists.";
export const SELECTED_FOLDER_MISSING_MESSAGE = "The selected local folder no longer exists.";
export const SAVED_FOLDER_MISSING_MESSAGE = "The saved local folder no longer exists.";

export const SYNC_COMMIT_MESSAGE = "Sync from local folder";
export const SOURCE_STATUS_LABELS = Object.freeze({
  fresh: "Latest",
  stale: "Older",
  missing: "No date",
  disconnected: "Not connected",
});
