// The cards that lie over the picture while nobody plays: the menu, the question before a night is lost, the pause, and the end.
import { TITLE, WORDS } from './words.js';

/**
 * play(): go on with the night there is, playAnew(): begin another; both are done when the player has the controls, or cannot get them.
 * opened(kind): tells which card lies there now: 'menu', 'pause' or 'over', or '' when it is gone. fullGameUrl(): where the menu of a part of the game sends the player, or '' in the whole one. tellNight(): what the menu says of the night one can go on with, or '' if there is none. settingsBar: stands on menu and pause, languageBar: on the menu.
 * Returns { loading(share), stuck(), lost(): the graphics card has thrown the pictures away; after it no other card comes, menu(), pause(has: ids of the things and keys that they have), over({ title, text, isDead, score (of who got out), isRecord, lines: see result.js }), part(url): a part of the game is over, and goes on there, close(),
 * write(): the menu lies there, and the language is another now }.
 */
export function createCards({ play, playAnew, opened, tellNight, fullGameUrl, settingsBar, languageBar }) {
  const card = document.getElementById('card');
  const title = card.querySelector('h1');
  const line = card.querySelector('p');
  const [choices, list, keysFound, keys, touches, more, score, result] = ['choices', 'list', 'keys-found', 'keys', 'touches', 'more', 'score', 'result'].map((id) => document.getElementById(id));
  let isLost = false;
  let lines = []; // of the witch's list: [id of the thing, its line]
  more.append(settingsBar);
  choices.after(languageBar);
  writeLists();

  function writeLists() {
    lines = Object.entries(WORDS.list).map(([id, text]) => [id, element('li', text)]);
    list.replaceChildren(...lines.map(([, one]) => one));
    keys.replaceChildren(...pairs(WORDS.keys));
    touches.replaceChildren(...pairs(Object.entries(WORDS.fingers).map(([name, text]) => [createIcon(name), text])));
  }

  /** kind: 'menu', 'question', 'pause', 'over', 'part' or 'lost': the page shows by it what belongs there. buttons: [words, act] each, the main one first; act: what it does, or the address it opens. */
  function open(kind, heading, text, ...buttons) {
    if (isLost) return;
    card.className = `is-${kind}`;
    title.textContent = heading;
    line.textContent = text;
    choices.replaceChildren(...buttons.map(([words, act]) => (typeof act === 'string' ? createLink : createButton)(words, act)));
    card.hidden = false;
  }

  /** The browser may take a second to hand over the mouse; until then a second click would only do harm. */
  async function start(act) {
    card.inert = true;
    await act();
    card.inert = false;
  }

  function menu() {
    const told = tellNight();
    const goOn = [WORDS.resume, () => start(play)];
    const anew = [WORDS.newNight, () => (told ? ask() : start(playAnew))];
    const fullGame = fullGameUrl();
    open('menu', TITLE, told, ...(told ? [goOn, anew] : [anew]), ...(fullGame ? [[WORDS.fullGame, fullGame]] : []));
    opened('menu');
  }

  const ask = () => open('question', WORDS.sure.title, WORDS.sure.text, [WORDS.sure.yes, () => start(playAnew)], [WORDS.sure.no, menu]);
  const toMenu = () => [WORDS.menu, menu];

  return {
    loading: (share) => open('menu', TITLE, `${WORDS.loading} ${Math.round(share * 100)}%`),
    stuck: () => open('menu', TITLE, WORDS.stuck),
    lost() {
      open('lost', WORDS.lost.title, WORDS.lost.text, [WORDS.lost.yes, () => location.reload()]);
      isLost = true;
    },
    menu,
    pause(has) {
      for (const [id, one] of lines) one.classList.toggle('is-found', has.has(id));
      const names = Object.entries(WORDS.keyNames).filter(([lock]) => has.has(`${lock}-key`)).map(([, name]) => name);
      keysFound.textContent = names.length ? `${WORDS.keysFound}: ${names.join(', ')}` : '';
      open('pause', WORDS.paused, '', [WORDS.goOn, () => start(play)], toMenu());
      opened('pause');
    },
    over(end) {
      score.textContent = end.isDead ? '' : `${WORDS.score} ${end.score}`;
      if (end.isRecord) score.append(' ', element('strong', WORDS.record));
      result.replaceChildren(...pairs(end.lines));
      open('over', end.title, end.text, [WORDS.newNight, () => start(playAnew)], toMenu());
      card.classList.toggle('is-dead', end.isDead);
      opened('over');
    },
    part(url) {
      open('part', WORDS.part.title, WORDS.part.text, [WORDS.part.goOn, url], [WORDS.newNight, () => start(playAnew)], toMenu());
      opened('over');
    },
    close() {
      card.hidden = true;
      opened('');
    },
    write() {
      writeLists();
      menu();
    },
  };
}

function createButton(words, act) {
  const button = element('button', words);
  button.type = 'button';
  button.addEventListener('click', act);
  return button;
}

/** In a new tab: the game stands inside a page of itch.io. */
function createLink(words, url) {
  const link = element('a', words);
  Object.assign(link, { href: url, target: '_blank', rel: 'noopener' });
  return link;
}

/** One of those on the buttons for the fingers, see index.html. */
function createIcon(name) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  icon.setAttribute('viewBox', '0 0 24 24');
  drawing.setAttribute('href', `#${name}-icon`);
  icon.append(drawing);
  return icon;
}

/** For a list with two columns. */
const pairs = (lines) => lines.flatMap(([left, right]) => [element('dt', left), element('dd', right)]);

/** inside: words, or another element. */
function element(name, inside) {
  const made = document.createElement(name);
  made.append(inside);
  return made;
}
