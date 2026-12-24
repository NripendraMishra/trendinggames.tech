// The cards that lie over the picture while no night is being played: the menu, the rules, the pause, and the end of a night.
import { CUTS } from './night.js';
import { isLast, nightAfter, NIGHTS } from './nights.js';
import { clockAt, WORDS } from './words.js';

const byId = (id) => document.getElementById(id);
const roomOf = (at) => WORDS.rooms[NIGHTS[at].room.id];

function createButton(text, act) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', act);
  return button;
}

/** at, everywhere: the place of the night in NIGHTS. What the buttons do: onPlay(at), onResume(), onMenu(). */
export function createCards({ onPlay, onResume, onMenu }) {
  const [card, title, text, choices, nights] = ['card', 'card-title', 'card-text', 'choices', 'nights'].map(byId);
  const toMenu = [WORDS.menu, onMenu];

  /**
   * look: 'over' lets the room show through, 'black' hides it, 'menu' is for the first card. buttons: [words, act], the
   * main one first.
   */
  function open(look, heading, lines, ...buttons) {
    card.className = look;
    title.textContent = heading;
    text.innerHTML = lines.map((line) => `<p>${line}</p>`).join('');
    choices.replaceChildren(...buttons.map(([words, act]) => createButton(words, act)));
    nights.replaceChildren();
    card.hidden = false;
  }

  function close() {
    card.hidden = true;
  }

  /** at: the night to go on with, won: how many nights the player got through, now or on an earlier visit. */
  function openMenu(at, won) {
    const play = [WORDS.start(at + 1), () => onPlay(at)];
    const openRules = (button) => open('over', WORDS.rules.title, WORDS.rules.lines, button);
    const readRules = [WORDS.rules.button, () => openRules([WORDS.back, () => openMenu(at, won)])];
    if (!won) {
      open('menu', WORDS.title, [], [play[0], () => openRules(play)], readRules); // nobody starts without having seen them
      return;
    }
    open('menu', WORDS.title, [], [at ? WORDS.goOn(at + 1) : WORDS.anew, play[1]], readRules);
    nights.append(...NIGHTS.map((_, place) => nightButton(place, place > won)));
  }

  function nightButton(at, isLocked) {
    const button = createButton(WORDS.night(at + 1), () => onPlay(at));
    const room = document.createElement('small');
    room.textContent = isLocked ? WORDS.locked : roomOf(at);
    button.append(room);
    button.disabled = isLocked;
    return button;
  }

  const openRoom = (at) => open('black', WORDS.night(at + 1), [roomOf(at)]);
  const openStuck = (at) => open('over', WORDS.stuck.title, [WORDS.stuck.text], [WORDS.stuck.button, () => onPlay(at)], toMenu);

  /** The room is hidden: or one could search it for as long as one likes. */
  const openPause = (night, at) => open('black', WORDS.paused.title, [`${WORDS.night(at + 1)} · ${clockAt(night.minutes)}`, WORDS.paused.text], [WORDS.paused.button, onResume], toMenu);

  /** night: one that is over. */
  function openEnd(night, at) {
    const found = WORDS.found(night.found, CUTS);
    const next = nightAfter(at, night.phase);
    const play = (words) => [words, () => onPlay(next)];
    if (night.phase === 'lost') open('over', WORDS.lost.title, [WORDS.lost.text(clockAt(night.minutes))], play(WORDS.again(next + 1)), toMenu);
    else if (isLast(at)) open('over', WORDS.wonAll.title, [WORDS.wonAll.text, found], play(WORDS.anew), toMenu);
    else open('over', WORDS.won.title(at + 1), [found, WORDS.won.next(roomOf(next))], play(WORDS.start(next + 1)), toMenu);
  }

  return {
    get isOpen() { return !card.hidden; },
    pressMain: () => choices.firstElementChild?.click(),
    openMenu, openRoom, openStuck, openPause, openEnd, close,
  };
}
