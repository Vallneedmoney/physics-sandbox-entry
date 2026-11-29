// Input: mouse position mapped into the 1280x720 playfield, keyboard
// shortcuts, and toolbar clicks. The canvas scales to the window; this
// module converts every client coordinate through the same scale, so a
// click lands on the same point the renderer paints.
import { FIELD } from './config.js';

export function createInput(canvas, handlers) {
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function fit() {
    const rect = canvas.getBoundingClientRect();
    scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    offsetX = (rect.width - FIELD.width * scale) / 2;
    offsetY = (rect.height - FIELD.height * scale) / 2;
    return { scale, offsetX, offsetY };
  }

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  canvas.addEventListener('mousedown', (e) => {
    const p = toField(e.clientX, e.clientY);
    handlers.onDown?.(p.x, p.y, e.button);
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toField(e.clientX, e.clientY);
    handlers.onMove?.(p.x, p.y);
  });
  window.addEventListener('mouseup', (e) => {
    const p = toField(e.clientX, e.clientY);
    handlers.onUp?.(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    handlers.onKey?.(key, e);
  });

  return { fit, toField };
}
