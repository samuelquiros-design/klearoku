import {
  GITHUB_API_BASE_URL,
  GITHUB_API_VERSION,
  GITHUB_JSON_MEDIA_TYPE,
  GITHUB_OBJECT_MEDIA_TYPE,
  GITHUB_RAW_MEDIA_TYPE,
  HTTP_NOT_FOUND,
  HTTP_UNAUTHORIZED,
} from "../config/constants.js";
import { state } from "../config/state.js";

export class GitHubApiError extends Error {
  constructor(status, detail = "") {
    super(`GitHub API ${status}${detail}`);
    this.name = "GitHubApiError";
    this.status = status;
  }
}

export function isGitHubCredentialError(err) {
  return err instanceof GitHubApiError && err.status === HTTP_UNAUTHORIZED;
}

function encodePath(path) {
  return path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
}

async function sendContentsRequest(path, options = {}) {
  if (!state.github) throw new Error("No active GitHub session.");
  const { owner, repo, token } = state.github;
  const url = `${GITHUB_API_BASE_URL}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodePath(path)}`;

  const response = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      Accept: GITHUB_JSON_MEDIA_TYPE,
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
      ...(options.headers || {}),
    },
  });

  const isRead = !options.method || options.method === "GET";
  if (response.status === HTTP_NOT_FOUND && isRead) return null;

  if (!response.ok) {
    let detail = "";
    try {
      const data = await response.json();
      detail = data?.message ? ` (${data.message})` : "";
    } catch {
    }
    throw new GitHubApiError(response.status, detail);
  }

  return response;
}

export async function assertGithubRepoAccess() {
  if (!state.github) throw new Error("No active GitHub session.");
  const { owner, repo, token } = state.github;
  const url = `${GITHUB_API_BASE_URL}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Accept: GITHUB_JSON_MEDIA_TYPE,
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
  });

  if (response.ok) return;
  const detail = response.status === HTTP_NOT_FOUND ? " (repository not found, or the token has no access to it)" : "";
  throw new GitHubApiError(response.status, detail);
}

export async function requestGithubContents(path, options = {}) {
  const response = await sendContentsRequest(path, options);
  return response ? response.json() : null;
}

export async function requestGithubFileBytes(path) {
  const response = await sendContentsRequest(path, { headers: { Accept: GITHUB_RAW_MEDIA_TYPE } });
  return response ? new Uint8Array(await response.arrayBuffer()) : null;
}

export async function requestGithubFileSha(path) {
  const meta = await requestGithubContents(path, { headers: { Accept: GITHUB_OBJECT_MEDIA_TYPE } });
  return meta?.sha || null;
}

export function putGithubFile(path, contentBase64, message, sha = null) {
  const body = { message, content: contentBase64 };
  if (sha) body.sha = sha;
  return requestGithubContents(path, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function deleteGithubFile(path, sha, message) {
  return requestGithubContents(path, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, sha }),
  });
}
