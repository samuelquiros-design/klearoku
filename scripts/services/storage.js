import { AUTO_SYNC_STORAGE_KEY } from "../config/constants.js";

// ---- Safe access ----

export function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
  }
}

export function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
  }
}

// ---- Preferences ----

export function loadAutoSyncPreference() {
  const raw = readStorage(AUTO_SYNC_STORAGE_KEY);
  return raw === null ? true : raw === "true";
}

export function saveAutoSyncPreference(enabled) {
  writeStorage(AUTO_SYNC_STORAGE_KEY, String(Boolean(enabled)));
}
