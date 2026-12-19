// The menu (DOM): its pages and their buttons. What it offers is decided in menu-rules.js, what a button does in main.js.
import { WORDS } from './words.js';
import { makeButton as button, makeFinds, listenForArrows } from './panel-parts.js';

/** onPlay(level): starts that level. onRestart(): forgets everything and starts Level 1. onTouch(): the first click or key, when a browser lets sound begin. Returns { show(offer), hide(), isOpen() }. */
export function createMenu({ onPlay, onRestart, onTouch }) {
  const words = WORDS.menu;
  const menu = document.getElementById('menu');
  const pages = Object.fromEntries([...menu.querySelectorAll('[data-page]')].map((page) => [page.dataset.page, page]));
  const buttons = menu.querySelector('.buttons');
  const levels = menu.querySelector('.levels');
  const finds = menu.querySelector('.finds');
  let cameFrom = null; // the button that opened the page

  function openPage(name) {
    cameFrom = name === 'main' ? cameFrom : document.activeElement;
    for (const [each, page] of Object.entries(pages)) page.hidden = each !== name;
    if (name === 'main' && cameFrom?.isConnected) cameFrom.focus();
    else pages[name].querySelector('button:not(:disabled)').focus();
  }

  function show(offer) {
    const { hasBegun, next } = offer;
    buttons.replaceChildren(
      button(hasBegun ? words.goOn(next) : words.start, () => onPlay(next), 'first'),
      ...(hasBegun ? [button(words.levels, () => openPage('levels')), button(words.restart, () => openPage('restart'))] : []),
      button(words.controls, () => openPage('controls')),
    );
    levels.replaceChildren(...offer.levels.map(levelButton));
    finds.replaceChildren(...makeFinds(offer.finds));
    menu.querySelector('.count').textContent = offer.tally;
    menu.hidden = false;
    cameFrom = null;
    openPage('main');
  }

  function levelButton({ number, name, isOpen, isElsewhere, thing, isFound }) {
    const one = button('', () => onPlay(number));
    const [title, note] = [document.createElement('b'), document.createElement('small')];
    title.textContent = `${number}. ${name}`;
    note.textContent = isElsewhere ? WORDS.full.isThere : !isOpen ? words.isShut : !thing ? words.nothingHere : isFound ? words.isFound(thing) : words.isMissing(thing);
    note.className = isOpen && thing ? (isFound ? 'has' : 'missing') : '';
    one.append(title, note);
    one.disabled = !isOpen;
    return one;
  }

  menu.querySelectorAll('[data-back]').forEach((one) => one.addEventListener('click', () => openPage('main')));
  menu.querySelector('[data-restart]').addEventListener('click', onRestart);
  for (const type of ['pointerdown', 'click']) menu.addEventListener(type, onTouch); // a finger lets sound begin only with the click
  addEventListener('keydown', ({ code }) => {
    if (menu.hidden) return;
    onTouch();
    if (code === 'Escape' && pages.main.hidden) openPage('main');
  });
  listenForArrows(menu);

  return { show, hide: () => (menu.hidden = true), isOpen: () => !menu.hidden };
}
