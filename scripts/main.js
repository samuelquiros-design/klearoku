import { state } from "./config/state.js";
import { dom } from "./dom/elements.js";
import { bindEvents } from "./events/bind-events.js";
import { setBanner } from "./dom/helpers.js";
import { restoreRememberedSources } from "./features/restore-session.js";
import { loadSavedSlug } from "./services/github-session.js";
import { loadAutoSyncPreference } from "./services/storage.js";
import { initPickers } from "./ui/pickers.js";
import { updateUi } from "./ui/view.js";

const SERVICE_WORKER_URL = "./sw.js";

async function initApp() {
  state.autoSync = loadAutoSyncPreference();
  initPickers();
  bindEvents();

  const savedSlug = loadSavedSlug();
  if (savedSlug) {
    dom.repoInput.value = savedSlug;
    dom.menuRepoInput.value = savedSlug;
  }

  try {
    await restoreRememberedSources();
  } catch (err) {
    console.error("App start failed:", err);
    setBanner(`Something went wrong while starting the app (${err.message}). Reload to try again.`);
  }
  updateUi();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
        updateViaCache: "none",
      });
      await registration.update().catch(() => {
      });
    } catch (err) {
      console.warn("Service worker registration failed:", err);
    }
  });
}

initApp();
registerServiceWorker();
