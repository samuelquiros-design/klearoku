export const FALLBACK_SLUG = "game";

function stripDiacritics(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function slugify(raw = "") {
  return (
    stripDiacritics(String(raw || "").trim().toLowerCase())
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || FALLBACK_SLUG
  );
}

export function normalizeNameKey(raw = "") {
  return stripDiacritics(String(raw || "").trim().toLowerCase())
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
