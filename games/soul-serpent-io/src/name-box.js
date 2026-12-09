// The one real text box of the game (a canvas cannot take typing, and a real box brings the phone keyboard): the
// online name. It sits over the place the online screen leaves for it; hidden everywhere else.
import { NAME_MAX } from './save.js';

let box = null;

function create() {
  box = document.createElement('input');
  box.id = 'name-box';
  Object.assign(box, { type: 'text', maxLength: NAME_MAX, placeholder: 'Your name', autocomplete: 'nickname', spellcheck: false, enterKeyHint: 'go' });
  box.setAttribute('aria-label', 'Your name');
  document.body.appendChild(box);
}

/** Shows the box over rect { x, y, w, h } (CSS px), with value the first time it shows. */
export function place(rect, value) {
  if (!box) create();
  if (box.hidden !== false) {
    box.value = value;
    box.hidden = false;
  }
  Object.assign(box.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px`, fontSize: `${Math.round(rect.h * 0.42)}px` });
}

export function hide() {
  if (!box || box.hidden) return;
  box.hidden = true;
  box.blur();
}

export const value = () => (box ? box.value.trim() : '');
export const isTyping = (e) => !!box && e.target === box;
