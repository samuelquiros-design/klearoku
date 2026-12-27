import { PICKER_CLOSE_CLICK_GUARD_MS } from "../config/constants.js";
import { createElement } from "../dom/helpers.js";

export const POPOVER_SUPPORTED = typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype;

let lastCloseTime = 0;

export function wasPickerJustClosed() {
  return performance.now() - lastCloseTime < PICKER_CLOSE_CLICK_GUARD_MS;
}

function positionPanel(panel, trigger) {
  const anchor = trigger.getBoundingClientRect();
  const gap = parseFloat(getComputedStyle(panel).marginTop) || 0;
  const viewportHeight = document.documentElement.clientHeight;
  const height = panel.offsetHeight;

  const spaceBelow = viewportHeight - anchor.bottom - 2 * gap;
  const spaceAbove = anchor.top - 2 * gap;
  const placeBelow = height <= spaceBelow || spaceBelow >= spaceAbove;
  const available = placeBelow ? spaceBelow : spaceAbove;
  if (height > available) panel.style.maxHeight = `${available}px`;

  const shownHeight = Math.min(height, available);
  const borderBoxTop = placeBelow ? anchor.bottom + gap : anchor.top - gap - shownHeight;

  panel.style.top = `${borderBoxTop - gap}px`;
  panel.style.left = `${anchor.left}px`;
}

export function createPicker({ native, iconClass, popupType, panelClass = "", render, focusInitial }) {
  const label = document.querySelector(`label[for="${native.id}"]`);
  const triggerId = `${native.id}Trigger`;
  const panelId = `${native.id}Panel`;

  const text = createElement("span", { className: "picker-trigger-text", attributes: { id: `${triggerId}Text` } });
  const icon = createElement("span", {
    className: `picker-icon icon-mask ${iconClass}`,
    attributes: { "aria-hidden": "true" },
  });
  const trigger = createElement("button", {
    className: "picker-trigger",
    attributes: {
      type: "button",
      id: triggerId,
      popovertarget: panelId,
      "aria-haspopup": popupType,
      "aria-expanded": "false",
      "aria-controls": panelId,
      "aria-labelledby": `${label.id} ${text.id}`,
    },
  }, [text, icon]);
  const panel = createElement("div", {
    className: `picker-panel ${panelClass}`.trim(),
    attributes: { id: panelId, popover: "auto" },
  });

  native.hidden = true;
  native.tabIndex = -1;
  native.after(trigger, panel);
  label.htmlFor = triggerId;
  native.focus = (options) => trigger.focus(options);
  Object.defineProperty(native, "disabled", {
    get: () => native.hasAttribute("disabled"),
    set: (disabled) => {
      native.toggleAttribute("disabled", Boolean(disabled));
      trigger.disabled = Boolean(disabled);
    },
  });

  function isOpen() {
    return panel.matches(":popover-open");
  }

  function close() {
    if (isOpen()) panel.hidePopover();
  }

  function open() {
    if (!isOpen()) panel.showPopover();
  }

  const closeOnScroll = (event) => {
    if (!panel.contains(event.target)) close();
  };

  panel.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") {
      lastCloseTime = performance.now();
      return;
    }
    render();
    panel.style.visibility = "hidden";
    panel.style.maxHeight = "";
    panel.style.width = `${trigger.getBoundingClientRect().width}px`;
  });

  panel.addEventListener("toggle", (event) => {
    const opened = event.newState === "open";
    trigger.setAttribute("aria-expanded", String(opened));
    if (opened) {
      positionPanel(panel, trigger);
      panel.style.visibility = "";
      window.addEventListener("resize", close);
      document.addEventListener("scroll", closeOnScroll, true);
      focusInitial();
    } else {
      window.removeEventListener("resize", close);
      document.removeEventListener("scroll", closeOnScroll, true);
    }
  });

  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      trigger.focus();
    } else if (event.key === "Tab") {
      close();
    }
  });

  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    }
  });

  return {
    trigger,
    panel,
    labelId: label.id,
    open,
    close,
    setTriggerText(value, isEmpty) {
      text.textContent = value;
      trigger.toggleAttribute("data-empty", Boolean(isEmpty));
    },
    commit(value) {
      native.value = value;
      native.dispatchEvent(new Event("input", { bubbles: true }));
      native.dispatchEvent(new Event("change", { bubbles: true }));
      close();
      trigger.focus();
    },
  };
}
