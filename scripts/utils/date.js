export const MIN_YEAR = 1970;
export const MAX_YEAR = 9999;
const DISPLAY_DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const RELATIVE_TIME_STEPS = [
  { unit: "second", size: 60 },
  { unit: "minute", size: 60 },
  { unit: "hour", size: 24 },
  { unit: "day", size: 30 },
  { unit: "month", size: 12 },
];

export function normalizeIsoUtc(raw = "") {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  const time = Date.parse(clean);
  if (Number.isNaN(time)) return "";
  return new Date(time).toISOString();
}

export function getNowIsoUtc() {
  return new Date().toISOString();
}

function isValidDateParts(day, month, year) {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < MIN_YEAR || y > MAX_YEAR) return false;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function normalizeDate(raw = "") {
  const clean = String(raw || "").trim();
  if (!clean) return "";

  const display = clean.match(DISPLAY_DATE_RE);
  if (display) {
    const [, dd, mm, yyyy] = display;
    return isValidDateParts(dd, mm, yyyy) ? `${dd}/${mm}/${yyyy}` : null;
  }

  const iso = clean.match(ISO_DATE_RE);
  if (iso) {
    const [, yyyy, mm, dd] = iso;
    return isValidDateParts(dd, mm, yyyy) ? `${dd}/${mm}/${yyyy}` : null;
  }

  return null;
}

export function toIsoDate(raw = "") {
  const normalized = normalizeDate(raw);
  if (!normalized) return "";
  const [dd, mm, yyyy] = normalized.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayIso() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${mm}-${dd}`;
}

export function getTodayDisplayDate() {
  return normalizeDate(getTodayIso());
}

export function getDateSortKey(raw = "") {
  const normalized = normalizeDate(raw);
  if (!normalized) return "";
  const [dd, mm, yyyy] = normalized.split("/");
  return `${yyyy}${mm}${dd}`;
}

export function formatCompactTimestamp(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  const yy = String(now.getFullYear()).slice(-2);
  const datePart = `${yy}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${datePart}-${timePart}`;
}

export function formatRelativeTime(isoTimestamp, now = Date.now()) {
  const normalized = normalizeIsoUtc(isoTimestamp);
  if (!normalized) return "";

  let value = Math.max(0, Math.floor((now - Date.parse(normalized)) / 1000));
  for (const { unit, size } of RELATIVE_TIME_STEPS) {
    if (value < size) return formatAgo(value, unit);
    value = Math.floor(value / size);
  }
  return formatAgo(value, "year");
}

function formatAgo(value, unit) {
  return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
}
