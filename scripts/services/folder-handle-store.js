import {
  DB_NAME,
  DB_VERSION,
  LOCAL_SESSION_STORAGE_KEY,
  ROOT_HANDLE_KEY,
  STORE_NAME,
} from "../config/constants.js";
import { state } from "../config/state.js";
import { readStorage, removeStorage, writeStorage } from "./storage.js";

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function runTransaction(mode, operation) {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const request = operation(transaction.objectStore(STORE_NAME));
        transaction.oncomplete = () => {
          db.close();
          resolve(request?.result);
        };
        const fail = () => {
          db.close();
          reject(transaction.error);
        };
        transaction.onerror = fail;
        transaction.onabort = fail;
      })
  );
}

export function setRememberedLocalSession(remembered) {
  if (remembered) writeStorage(LOCAL_SESSION_STORAGE_KEY, "true");
  else removeStorage(LOCAL_SESSION_STORAGE_KEY);
}

export function isLocalSessionRemembered() {
  return readStorage(LOCAL_SESSION_STORAGE_KEY) === "true";
}

export async function saveFolderHandle(handle) {
  if (!handle) return;
  state.savedFolderHandle = handle;
  try {
    await runTransaction("readwrite", (store) => store.put(handle, ROOT_HANDLE_KEY));
  } catch {
  }
}

export async function clearSavedFolderHandle() {
  state.savedFolderHandle = null;
  setRememberedLocalSession(false);
  try {
    await runTransaction("readwrite", (store) => store.delete(ROOT_HANDLE_KEY));
  } catch {
  }
}

export async function loadSavedFolderHandle() {
  try {
    const handle = await runTransaction("readonly", (store) => store.get(ROOT_HANDLE_KEY));
    return handle || null;
  } catch {
    return null;
  }
}
