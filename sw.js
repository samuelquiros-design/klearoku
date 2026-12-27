const CACHE_VERSION = 3;
const CACHE_PREFIX = "klearoku-v";
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const HTTP_OK = 200;
const OFFLINE_FALLBACK_URL = "./index.html";

const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/icon.svg",
  "./assets/ui/add.svg",
  "./assets/ui/calendar.svg",
  "./assets/ui/chevron-down.svg",
  "./assets/ui/chevron-left.svg",
  "./assets/ui/chevron-right.svg",
  "./assets/ui/chevrons-left.svg",
  "./assets/ui/chevrons-right.svg",
  "./assets/ui/close.svg",
  "./assets/ui/cloud.svg",
  "./assets/ui/delete.svg",
  "./assets/ui/download.svg",
  "./assets/ui/edit.svg",
  "./assets/ui/folder.svg",
  "./assets/ui/logout.svg",
  "./assets/ui/menu.svg",
  "./assets/ui/save.svg",
  "./assets/ui/sync-off.svg",
  "./assets/ui/sync-on.svg",
  "./assets/fonts/Manrope-Variable.woff2",
  "./assets/fonts/Sora-Variable.woff2",
  "./styles/tokens.css",
  "./styles/base.css",
  "./styles/layout.css",
  "./styles/cards.css",
  "./styles/menu.css",
  "./styles/modals.css",
  "./styles/game-form.css",
  "./styles/pickers.css",
  "./scripts/main.js",
  "./scripts/config/constants.js",
  "./scripts/config/state.js",
  "./scripts/dom/elements.js",
  "./scripts/dom/helpers.js",
  "./scripts/events/bind-events.js",
  "./scripts/features/backup.js",
  "./scripts/features/game-form.js",
  "./scripts/features/game-persistence.js",
  "./scripts/features/games-list.js",
  "./scripts/features/github-connection.js",
  "./scripts/features/local-connection.js",
  "./scripts/features/restore-session.js",
  "./scripts/features/screenshot-loader.js",
  "./scripts/features/screenshot-preview.js",
  "./scripts/features/screenshot-storage.js",
  "./scripts/features/session.js",
  "./scripts/features/sync.js",
  "./scripts/models/game.js",
  "./scripts/models/games-markdown.js",
  "./scripts/services/folder-handle-store.js",
  "./scripts/services/github-api.js",
  "./scripts/services/github-library.js",
  "./scripts/services/github-session.js",
  "./scripts/services/local-library.js",
  "./scripts/services/storage.js",
  "./scripts/services/zip.js",
  "./scripts/ui/confirm-dialog.js",
  "./scripts/ui/date-picker.js",
  "./scripts/ui/picker-base.js",
  "./scripts/ui/pickers.js",
  "./scripts/ui/screenshot-tilt.js",
  "./scripts/ui/select-picker.js",
  "./scripts/ui/screenshot-viewer.js",
  "./scripts/ui/source-badges.js",
  "./scripts/ui/view.js",
  "./scripts/utils/date.js",
  "./scripts/utils/encoding.js",
  "./scripts/utils/images.js",
  "./scripts/utils/text.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: "reload" })))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request, { cache: "no-store" })
      .then((response) => {
        if (response && response.status === HTTP_OK && response.type === "basic") {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { cacheName: CACHE_NAME });
        if (cached) return cached;
        if (request.mode === "navigate") return caches.match(OFFLINE_FALLBACK_URL, { cacheName: CACHE_NAME });
        return Response.error();
      })
  );
});
