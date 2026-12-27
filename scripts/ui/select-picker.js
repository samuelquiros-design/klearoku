import { PICKER_TYPEAHEAD_RESET_MS } from "../config/constants.js";
import { createElement } from "../dom/helpers.js";
import { createPicker } from "./picker-base.js";

export function createSelectPicker(select) {
  let typedText = "";
  let typedTimer = 0;

  const picker = createPicker({
    native: select,
    iconClass: "icon-chevron-down",
    popupType: "listbox",
    render,
    focusInitial,
  });

  const getOptions = () => [...picker.panel.querySelectorAll(".picker-option")];

  function render() {
    const list = createElement("ul", {
      className: "picker-list",
      attributes: { role: "listbox", "aria-labelledby": picker.labelId },
    });
    for (const option of select.options) {
      if (option.hidden || option.disabled) continue;
      list.append(
        createElement("li", {
          className: "picker-option",
          text: option.text,
          attributes: {
            role: "option",
            tabindex: "-1",
            "data-value": option.value,
            "aria-selected": String(option.value === select.value),
          },
        })
      );
    }
    picker.panel.replaceChildren(list);
  }

  function focusInitial() {
    const options = getOptions();
    (options.find((option) => option.getAttribute("aria-selected") === "true") || options[0])?.focus();
  }

  function focusByTyping(character) {
    window.clearTimeout(typedTimer);
    typedText += character.toLowerCase();
    typedTimer = window.setTimeout(() => {
      typedText = "";
    }, PICKER_TYPEAHEAD_RESET_MS);
    getOptions()
      .find((option) => option.textContent.toLowerCase().startsWith(typedText))
      ?.focus();
  }

  picker.panel.addEventListener("click", (event) => {
    const option = event.target.closest(".picker-option");
    if (option) picker.commit(option.dataset.value);
  });

  picker.panel.addEventListener("keydown", (event) => {
    const options = getOptions();
    const index = options.indexOf(document.activeElement);
    const focusAt = (target) => options[Math.min(Math.max(target, 0), options.length - 1)]?.focus();

    if (event.key === "ArrowDown") focusAt(index + 1);
    else if (event.key === "ArrowUp") focusAt(index - 1);
    else if (event.key === "Home") focusAt(0);
    else if (event.key === "End") focusAt(options.length - 1);
    else if ((event.key === "Enter" || (event.key === " " && !typedText)) && index >= 0) picker.commit(options[index].dataset.value);
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) focusByTyping(event.key);
    else return;

    event.preventDefault();
  });

  function sync() {
    picker.setTriggerText(select.selectedOptions[0]?.text || "", !select.value);
  }
  select.addEventListener("change", sync);
  sync();

  return { sync };
}
