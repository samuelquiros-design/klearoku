import { createGameRecord, normalizePlatform, sortGames } from "./game.js";
import { getNowIsoUtc, normalizeDate, normalizeIsoUtc } from "../utils/date.js";

const UPDATED_COMMENT_RE = /<!--\s*klearoku-updated:\s*([^\s>]+)\s*-->/i;
const METADATA_LINE_RE = /^(?:-\s+)?\*\*([^*:]+):\*\*\s*(.+)$/;
const IMAGE_LINE_RE = /^!\[[^\]]*\]\(([^)\s]+)\)$/;
const HTML_COMMENT_LINE_RE = /^<!--[\s\S]*?-->$/;
const SECTION_SEPARATOR_RE = /^\s*---\s*$/m;

const PLATFORM_KEY = "platform";
const DATE_KEY = "date";

function normalizeLineEndings(text) {
  return String(text || "").replace(/\r\n?/g, "\n");
}

function extractUpdatedAtFromMarkdown(markdown = "") {
  const match = String(markdown || "").match(UPDATED_COMMENT_RE);
  return match ? normalizeIsoUtc(match[1]) : "";
}

function serializeGameMarkdown(rawGame) {
  const game = createGameRecord(rawGame);
  const lines = [`# ${game.title}`];
  if (game.platform) lines.push("", `- **Platform:** ${game.platform}`);
  if (game.createdAt) lines.push(`- **Date:** ${game.createdAt}`);
  if (game.image) lines.push("", `![${game.title}](${game.image})`);
  return lines.join("\n");
}

export function serializeGamesMarkdown(games = [], updatedAt = getNowIsoUtc()) {
  const timestamp = normalizeIsoUtc(updatedAt) || getNowIsoUtc();
  const header = `<!-- klearoku-updated: ${timestamp} -->`;
  const blocks = sortGames(games)
    .map((game) => serializeGameMarkdown(game).trim())
    .filter(Boolean);
  if (!blocks.length) return `${header}\n`;
  return `${header}\n\n${blocks.join("\n\n---\n\n")}\n`;
}

function parseGameMarkdown(markdown) {
  let title = "";
  let platform = "";
  let createdAt = "";
  let image = "";

  for (const line of normalizeLineEndings(markdown).split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || HTML_COMMENT_LINE_RE.test(trimmed)) continue;

    if (!title && /^#\s+(.+)$/.test(trimmed)) {
      title = trimmed.replace(/^#\s+/, "").trim();
      continue;
    }

    const metadata = trimmed.match(METADATA_LINE_RE);
    if (metadata) {
      const key = metadata[1].trim().toLowerCase();
      const value = metadata[2].trim();
      if (key === PLATFORM_KEY) platform = normalizePlatform(value);
      else if (key === DATE_KEY) createdAt = normalizeDate(value) || "";
      continue;
    }

    const imageMatch = !image && trimmed.match(IMAGE_LINE_RE);
    if (imageMatch) image = imageMatch[1].trim();
  }

  return createGameRecord({ title, platform, createdAt, image });
}

export function parseGamesMarkdown(markdown) {
  const normalized = normalizeLineEndings(markdown);
  const updatedAt = extractUpdatedAtFromMarkdown(normalized);
  if (!normalized.trim()) return { games: [], updatedAt };

  const games = [];
  for (const section of normalized.split(SECTION_SEPARATOR_RE)) {
    if (!section.trim()) continue;
    const game = parseGameMarkdown(section);
    if (game.title) games.push(game);
  }
  return { games, updatedAt };
}
