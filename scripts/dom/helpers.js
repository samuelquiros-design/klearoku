import { dom } from "./elements.js";

export function setBanner(message = "") {
  dom.statusMessage.textContent = message;
  dom.statusBanner.hidden = !message;
}

export function setError(element, message = "") {
  if (!element) return;
  element.textContent = message;
  element.hidden = !message;
}

export function setFieldInvalid(input, invalid) {
  input.closest(".field")?.classList.toggle("invalid", Boolean(invalid));
}

export function clearInvalidFields(inputs) {
  for (const input of inputs) setFieldInvalid(input, false);
}

export function createElement(tagName, { className = "", text = "", attributes = {} } = {}, children = []) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text) element.textContent = text;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  for (const child of children) element.append(child);
  return element;
}
