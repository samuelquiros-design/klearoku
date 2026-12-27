import { SOURCE_STATUS_LABELS } from "../config/constants.js";
import { state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { createElement } from "../dom/helpers.js";
import { formatRelativeTime, normalizeIsoUtc } from "../utils/date.js";

const STATUS_CLASSES = Object.keys(SOURCE_STATUS_LABELS).map((status) => `status-${status}`);

function describeSource(connected, timestamp) {
  const normalized = connected ? normalizeIsoUtc(timestamp) : "";
  return {
    connected,
    dated: Boolean(normalized),
    ms: normalized ? Date.parse(normalized) : 0,
    relativeTime: normalized ? formatRelativeTime(normalized) : "",
  };
}

function resolveStatuses(github, local) {
  const baseStatus = (source) => (!source.connected ? "disconnected" : source.dated ? "fresh" : "missing");
  const statuses = { github: baseStatus(github), local: baseStatus(local) };

  if (github.dated && local.dated && github.ms !== local.ms) {
    statuses[github.ms < local.ms ? "github" : "local"] = "stale";
  }
  return statuses;
}

function renderBadge({ badge, dot, text }, sourceName, status, relativeTime) {
  dot.classList.remove(...STATUS_CLASSES);
  dot.classList.add(`status-${status}`);
  badge.title = sourceName;

  const label = SOURCE_STATUS_LABELS[status];
  const spoken = relativeTime ? `${sourceName}, ${label.toLowerCase()}: ` : `${sourceName}: `;
  text.replaceChildren(createElement("span", { className: "visually-hidden", text: spoken }), relativeTime || label);
}

export function updateSourceBadges(githubActive, localActive) {
  const github = describeSource(githubActive, state.githubUpdatedAt);
  const local = describeSource(localActive, state.localUpdatedAt);
  const statuses = resolveStatuses(github, local);

  renderBadge(
    { badge: dom.githubSourceBadge, dot: dom.githubSourceDot, text: dom.githubSourceText },
    "GitHub",
    statuses.github,
    github.relativeTime
  );
  renderBadge(
    { badge: dom.localSourceBadge, dot: dom.localSourceDot, text: dom.localSourceText },
    "Local",
    statuses.local,
    local.relativeTime
  );
}
