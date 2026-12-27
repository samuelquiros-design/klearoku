import {
  GITHUB_SESSION_STORAGE_KEY,
  SLUG_STORAGE_KEY,
} from "../config/constants.js";
import { readStorage, removeStorage, writeStorage } from "./storage.js";

const GITHUB_URL_PREFIX_RE = /^https?:\/\/(www\.)?github\.com\//i;

export function parseRepoSlug(raw = "") {
  const clean = String(raw || "").trim().replace(/\/+$/, "");
  if (!clean) return null;
  const parts = clean.replace(GITHUB_URL_PREFIX_RE, "").split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const owner = parts[0].trim();
  const repo = parts[1].replace(/\.git$/i, "").trim();
  if (!owner || !repo) return null;
  return { owner, repo, slug: `${owner}/${repo}` };
}

export function loadSavedSlug() {
  return String(readStorage(SLUG_STORAGE_KEY) || "").trim();
}

export function saveSlug(slug) {
  writeStorage(SLUG_STORAGE_KEY, slug);
}

export function saveRememberedGitHubSession(session) {
  if (!session?.owner || !session?.repo || !session?.token) {
    removeStorage(GITHUB_SESSION_STORAGE_KEY);
    return;
  }
  writeStorage(
    GITHUB_SESSION_STORAGE_KEY,
    JSON.stringify({
      owner: String(session.owner).trim(),
      repo: String(session.repo).trim(),
      token: String(session.token).trim(),
    })
  );
}

export function loadRememberedGitHubSession() {
  try {
    const raw = readStorage(GITHUB_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const owner = String(parsed?.owner || "").trim();
    const repo = String(parsed?.repo || "").trim();
    const token = String(parsed?.token || "").trim();
    if (!owner || !repo || !token) return null;
    return { owner, repo, token, slug: `${owner}/${repo}` };
  } catch {
    return null;
  }
}

export function clearRememberedGitHubSession() {
  removeStorage(GITHUB_SESSION_STORAGE_KEY);
}
