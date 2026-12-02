// Keyboard and mouse, collected each frame: the main loop takes what happened
// and the world acts on it. Letters queue up as typed; clicks queue up as
// logical playfield points; the rest are one-shot actions.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_BACKSPACE = 4;
export const ACTION_SUBMIT = 8;
export const ACTION_CLEAR = 16;
export const ACTION_RESHUFFLE = 32;

export function createInput(canvas) {
  let actions = 0;
  const letters = [];
  const clicks = [];

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const x = (clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale;
    const y = (clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale;
    return { x, y };
  }

  function onKey(event) {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      actions |= ACTION_CONFIRM;
      if (key === 'Enter') actions |= ACTION_SUBMIT;
      event.preventDefault();
    } else if (event.shiftKey && key.toUpperCase() === 'R') {
      // Shift+R reshuffles: a plain R is the letter R, and must always type.
      // (Some browsers report the shifted key as 'r', so both cases count.)
      actions |= ACTION_RESHUFFLE;
      event.preventDefault();
    } else if (key === 'Backspace') {
      actions |= ACTION_BACKSPACE;
      event.preventDefault();
    } else if (key === 'Escape') actions |= ACTION_CLEAR;
    else if (/^[a-zA-Z]$/.test(key)) letters.push(key);
  }

  function onPointer(event) {
    clicks.push(toLogical(event.clientX, event.clientY));
  }

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onPointer);

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeLetters() {
      return letters.splice(0, letters.length);
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
