import { dom } from "../dom/elements.js";
import { createDatePicker } from "./date-picker.js";
import { POPOVER_SUPPORTED } from "./picker-base.js";
import { createSelectPicker } from "./select-picker.js";

let pickers = [];

export function initPickers() {
  if (!POPOVER_SUPPORTED) return;
  pickers = [createSelectPicker(dom.platformSelect), createDatePicker(dom.dateInput)];
}

export function syncPickers() {
  for (const picker of pickers) picker.sync();
}
