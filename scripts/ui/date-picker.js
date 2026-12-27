import { CALENDAR_FIRST_WEEKDAY, CALENDAR_LOCALE } from "../config/constants.js";
import { createElement } from "../dom/helpers.js";
import { getTodayIso, MAX_YEAR, MIN_YEAR, normalizeDate } from "../utils/date.js";
import { createPicker } from "./picker-base.js";

const DAYS_PER_WEEK = 7;
const MONTH_FORMAT = new Intl.DateTimeFormat(CALENDAR_LOCALE, { month: "long", year: "numeric" });
const DAY_FORMAT = new Intl.DateTimeFormat(CALENDAR_LOCALE, { dateStyle: "full" });
const WEEKDAY_FORMAT = new Intl.DateTimeFormat(CALENDAR_LOCALE, { weekday: "short" });

// ---- Date helpers (local time, ISO "YYYY-MM-DD" at the edges) ---------------

function toIso(date) {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

function parseIso(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isSelectableYear(date) {
  return date.getFullYear() >= MIN_YEAR && date.getFullYear() <= MAX_YEAR;
}

function addDays(iso, days) {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

function addMonths(iso, months) {
  const date = parseIso(iso);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return toIso(date);
}

const NAV_BUTTONS = [
  { action: "previous-year", label: "Previous year", icon: "icon-chevrons-left", months: -12 },
  { action: "previous-month", label: "Previous month", icon: "icon-chevron-left", months: -1 },
  { action: "next-month", label: "Next month", icon: "icon-chevron-right", months: 1 },
  { action: "next-year", label: "Next year", icon: "icon-chevrons-right", months: 12 },
];

export function createDatePicker(input) {
  let focusedIso = "";
  let title;
  let grid;

  const picker = createPicker({
    native: input,
    iconClass: "icon-calendar",
    popupType: "dialog",
    panelClass: "date-panel",
    render,
    focusInitial: () => focusDay(focusedIso),
  });
  picker.panel.setAttribute("role", "dialog");
  picker.panel.setAttribute("aria-label", "Choose date");

  function render() {
    focusedIso = normalizeDate(input.value) ? input.value : getTodayIso();

    title = createElement("span", { className: "date-title", attributes: { "aria-live": "polite" } });
    const header = createElement("div", { className: "date-header" });
    for (const { action, label, icon } of NAV_BUTTONS) {
      header.append(
        createElement("button", {
          className: "secondary date-nav",
          attributes: { type: "button", "data-action": action, "aria-label": label },
        }, [createElement("span", { className: `picker-icon icon-mask ${icon}`, attributes: { "aria-hidden": "true" } })])
      );
    }
    header.children[1].after(title);

    const weekdays = createElement("div", { className: "date-weekdays", attributes: { "aria-hidden": "true" } });
    for (let offset = 0; offset < DAYS_PER_WEEK; offset++) {
      const sunday = new Date(2023, 0, 1);
      sunday.setDate(sunday.getDate() + CALENDAR_FIRST_WEEKDAY + offset);
      weekdays.append(createElement("span", { text: WEEKDAY_FORMAT.format(sunday) }));
    }

    grid = createElement("div", { className: "date-grid" });
    picker.panel.replaceChildren(header, weekdays, grid);
    renderGrid();
  }

  function renderGrid() {
    const focused = parseIso(focusedIso);
    const firstOfMonth = new Date(focused.getFullYear(), focused.getMonth(), 1);
    const leadingBlanks = (firstOfMonth.getDay() - CALENDAR_FIRST_WEEKDAY + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    const daysInMonth = new Date(focused.getFullYear(), focused.getMonth() + 1, 0).getDate();
    const todayIso = getTodayIso();

    const cells = Array.from({ length: leadingBlanks }, () =>
      createElement("span", { attributes: { "aria-hidden": "true" } })
    );
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(focused.getFullYear(), focused.getMonth(), day);
      const iso = toIso(date);
      const button = createElement("button", {
        className: "date-day",
        text: String(day),
        attributes: {
          type: "button",
          "data-iso": iso,
          "aria-label": DAY_FORMAT.format(date),
          tabindex: iso === focusedIso ? "0" : "-1",
        },
      });
      if (iso === input.value) button.setAttribute("aria-pressed", "true");
      if (iso === todayIso) button.setAttribute("aria-current", "date");
      cells.push(button);
    }

    grid.replaceChildren(...cells);
    title.textContent = MONTH_FORMAT.format(firstOfMonth);
    for (const { action, months } of NAV_BUTTONS) {
      const target = parseIso(addMonths(focusedIso, months));
      picker.panel.querySelector(`[data-action="${action}"]`).disabled = !isSelectableYear(target);
    }
  }

  function focusDay(iso) {
    grid.querySelector(`[data-iso="${iso}"]`)?.focus();
  }

  function moveFocusTo(iso, { keepFocus = true } = {}) {
    if (!isSelectableYear(parseIso(iso))) return;
    focusedIso = iso;
    renderGrid();
    if (keepFocus) focusDay(iso);
  }

  picker.panel.addEventListener("click", (event) => {
    const day = event.target.closest(".date-day");
    if (day) {
      picker.commit(day.dataset.iso);
      return;
    }
    const nav = event.target.closest(".date-nav");
    if (nav && !nav.disabled) {
      const { months } = NAV_BUTTONS.find(({ action }) => action === nav.dataset.action);
      moveFocusTo(addMonths(focusedIso, months), { keepFocus: false });
    }
  });

  picker.panel.addEventListener("keydown", (event) => {
    const day = event.target.closest(".date-day");
    if (!day) return;

    const iso = day.dataset.iso;
    const weekdayIndex = (parseIso(iso).getDay() - CALENDAR_FIRST_WEEKDAY + DAYS_PER_WEEK) % DAYS_PER_WEEK;
    const targets = {
      ArrowLeft: addDays(iso, -1),
      ArrowRight: addDays(iso, 1),
      ArrowUp: addDays(iso, -DAYS_PER_WEEK),
      ArrowDown: addDays(iso, DAYS_PER_WEEK),
      Home: addDays(iso, -weekdayIndex),
      End: addDays(iso, DAYS_PER_WEEK - 1 - weekdayIndex),
      PageUp: addMonths(iso, event.shiftKey ? -12 : -1),
      PageDown: addMonths(iso, event.shiftKey ? 12 : 1),
    };
    if (!(event.key in targets)) return;

    event.preventDefault();
    moveFocusTo(targets[event.key]);
  });

  function sync() {
    const display = normalizeDate(input.value);
    picker.setTriggerText(display || "Select date", !display);
  }
  input.addEventListener("change", sync);
  sync();

  return { sync };
}
