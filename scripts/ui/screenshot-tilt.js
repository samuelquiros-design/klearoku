const DRAG_THRESHOLD = 8;

const clamp = (value) => Math.max(-1, Math.min(1, value));

export function enableScreenshotTilt(backdrop, card) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let pressedId = null;
  let startX = 0;
  let startY = 0;
  let dragged = false;
  let swallowNextClick = false;

  function resetTilt() {
    card.classList.remove("is-tilting");
    card.style.removeProperty("--tilt-x");
    card.style.removeProperty("--tilt-y");
    card.style.removeProperty("--tilt-strength");
  }

  function tiltToward(event) {
    if (reducedMotion.matches) return;
    const halfWidth = card.offsetWidth / 2;
    const halfHeight = card.offsetHeight / 2;
    const x = clamp((event.clientX - (card.offsetLeft + halfWidth)) / halfWidth);
    const y = clamp((event.clientY - (card.offsetTop + halfHeight)) / halfHeight);
    card.classList.add("is-tilting");
    card.style.setProperty("--tilt-x", x.toFixed(3));
    card.style.setProperty("--tilt-y", y.toFixed(3));
    card.style.setProperty("--tilt-strength", Math.max(Math.abs(x), Math.abs(y)).toFixed(3));
  }

  function endPress(event) {
    if (event.pointerId !== pressedId) return;
    pressedId = null;
    swallowNextClick = dragged;
    if (event.pointerType === "touch") resetTilt();
  }

  backdrop.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || pressedId !== null) return;
      pressedId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      dragged = false;
      swallowNextClick = false;
      backdrop.setPointerCapture(event.pointerId);
      tiltToward(event);
    },
    options
  );

  backdrop.addEventListener(
    "pointermove",
    (event) => {
      const isPressed = event.pointerId === pressedId;
      if (isPressed && !dragged && Math.hypot(event.clientX - startX, event.clientY - startY) > DRAG_THRESHOLD) {
        dragged = true;
      }
      if (isPressed || event.pointerType !== "touch") tiltToward(event);
    },
    options
  );

  backdrop.addEventListener("pointerup", endPress, options);
  backdrop.addEventListener("pointercancel", endPress, options);
  backdrop.addEventListener(
    "pointerleave",
    (event) => {
      if (event.pointerType !== "touch" && pressedId === null) resetTilt();
    },
    options
  );

  backdrop.addEventListener(
    "click",
    (event) => {
      if (!swallowNextClick) return;
      swallowNextClick = false;
      event.stopImmediatePropagation();
    },
    { ...options, capture: true }
  );

  return () => {
    controller.abort();
    resetTilt();
  };
}
