// Keyboard and pointer input for Lumen Rush. Movement keys are held (a vector the
// loop reads every step); dash is a one-shot press queued as a bit flag and taken once
// by the loop, so a press between two frames is never lost and never counted twice.
// Holding the mouse button steers the ship toward the pointer. Confirm starts /
// restarts, pause pauses, M toggles sound.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const DASH = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, canvas) {
  const held = new Set();
  let actions = 0;
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, held: false };

  function pointerToField(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    pointer.x = (event.clientX - rect.left) * scaleX;
    pointer.y = (event.clientY - rect.top) * scaleY;
  }

  window.addEventListener('keydown', (event) => {
    if (DASH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DASH;
    } else if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    pointer.held = false;
  });
  // Click / tap: on the title and end screens it confirms; in play it dashes.
  target.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    pointerToField(event);
    pointer.held = true;
    actions |= ACTION_DASH | ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    pointerToField(event);
  });
  target.addEventListener('pointerup', () => {
    pointer.held = false;
  });
  target.addEventListener('pointerleave', () => {
    pointer.held = false;
  });

  return {
    /** The held movement vector, each component -1..1. */
    move() {
      let mx = 0;
      let my = 0;
      for (const code of held) {
        if (LEFT.has(code)) mx -= 1;
        if (RIGHT.has(code)) mx += 1;
        if (UP.has(code)) my -= 1;
        if (DOWN.has(code)) my += 1;
      }
      return { mx, my };
    },
    /** The pointer's field position and whether its button is held. */
    pointer() {
      return pointer;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
