import { CONFIRM_CHOICE } from "../config/constants.js";
import { state } from "../config/state.js";
import { dom } from "../dom/elements.js";
import { syncModalLayers } from "./view.js";

export function confirmAction({ title = "Confirm", message = "", actions = [] }) {
  if (state.confirmResolver) {
    state.confirmResolver(CONFIRM_CHOICE.CANCEL);
    state.confirmResolver = null;
  }
  dom.confirmTitle.textContent = title;
  dom.confirmMessage.textContent = message;
  dom.confirmActions.replaceChildren();

  for (const action of actions) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.className = action.variant || "";
    button.addEventListener("click", () => closeConfirm(action.value));
    dom.confirmActions.appendChild(button);
  }

  dom.confirmModal.hidden = false;
  syncModalLayers();
  dom.confirmActions.querySelector("button")?.focus();

  return new Promise((resolve) => {
    state.confirmResolver = resolve;
  });
}

export function closeConfirm(result = CONFIRM_CHOICE.CANCEL) {
  if (dom.confirmModal.hidden) return;
  dom.confirmModal.hidden = true;
  syncModalLayers();
  const resolve = state.confirmResolver;
  state.confirmResolver = null;
  if (resolve) resolve(result);
}
