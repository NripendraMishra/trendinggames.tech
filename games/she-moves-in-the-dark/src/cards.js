// The cards that lie over the picture while no night is being played: the menu, the rules, the pause, and the end of a night.
import { isLast, nightAfter, NIGHTS } from './nights.js';
import { missedIn, resultOfAll, resultOfNight } from './result.js';
import { clockAt, TITLE, WORDS } from './words.js';

const byId = (id) => document.getElementById(id);
const roomOf = (at) => WORDS.rooms[NIGHTS[at].room.id];

function createButton(text, act) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', act);
  return button;
}

function createLine(html) {
  const line = document.createElement('p');
  line.innerHTML = html;
  return line;
}

/** at, everywhere: the place of the night in NIGHTS. What the buttons do: onPlay(at), onResume(), onMenu(). volumeBar: stands on the menu and the pause, languageBar: on the menu. */
export function createCards({ onPlay, onResume, onMenu, volumeBar, languageBar }) {
  const [card, title, text, choices, nights, extras] = ['card', 'card-title', 'card-text', 'choices', 'nights', 'extras'].map(byId);
  const toMenu = () => [WORDS.menu, onMenu];

  /**
   * look: 'over' lets the room show through, 'black' hides it, 'menu' is for the first card. lines: words, or
   * things made already. buttons: [words, act], the
   * main one first.
   */
  function open(look, heading, lines, ...buttons) {
    card.className = look;
    title.textContent = heading;
    text.replaceChildren(...lines.map((line) => (typeof line === 'string' ? createLine(line) : line)));
    choices.replaceChildren(...buttons.map(([words, act]) => createButton(words, act)));
    nights.replaceChildren();
    extras.replaceChildren();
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
      open('menu', TITLE, [], [play[0], () => openRules(play)], readRules); // nobody starts without having seen them
      extras.append(volumeBar, languageBar);
      return;
    }
    open('menu', TITLE, [], [at ? WORDS.goOn(at + 1) : WORDS.anew, play[1]], readRules);
    nights.append(...NIGHTS.map((_, place) => nightButton(place, place > won)));
    extras.append(volumeBar, languageBar);
  }

  function nightButton(at, isLocked) {
    const button = createButton(WORDS.night(at + 1), () => onPlay(at));
    const room = document.createElement('small');
    room.textContent = isLocked ? WORDS.locked : roomOf(at);
    button.append(room);
    button.disabled = isLocked;
    return button;
  }

  const openRoom = (at) => open('black', WORDS.night(at + 1), [roomOf(at), WORDS.opening]);
  const openStuck = (at) => open('over', WORDS.stuck.title, [WORDS.stuck.text], [WORDS.stuck.button, () => onPlay(at)], toMenu());

  /** The room is hidden: or one could search it for as long as one likes. */
  function openPause(night, at) {
    open('black', WORDS.paused.title, [`${WORDS.night(at + 1)} · ${clockAt(night.minutes)}`, WORDS.paused.text], [WORDS.paused.button, onResume], toMenu());
    extras.append(volumeBar);
  }

  /** night: one that is over. progress: with this night in it. */
  function openEnd(night, at, progress) {
    const next = nightAfter(at, night.phase);
    const result = resultOfNight(night);
    const play = (words) => [words, () => onPlay(next)];
    if (night.phase === 'lost') open('over', WORDS.lost.title, [WORDS.lost.text(clockAt(night.minutes)), ...result], play(WORDS.again(next + 1)), toMenu());
    else if (isLast(at)) open('over', WORDS.wonAll.title, [WORDS.wonAll.text, ...resultOfAll(progress), ...missedIn(night)], play(WORDS.anew), toMenu());
    else open('over', WORDS.won.title(at + 1), [...result, WORDS.won.next(roomOf(next))], play(WORDS.start(next + 1)), toMenu());
  }

  return {
    get isOpen() { return !card.hidden; },
    pressMain: () => choices.firstElementChild?.click(),
    openMenu, openRoom, openStuck, openPause, openEnd, close,
  };
}
