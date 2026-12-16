// What the menu screens say and choose: the levels, the rules of the game, the settings and the garage.
import { CHOICES, LEVELS, PAINT_STARS, STARS, isUnlocked } from './progress.js';
import { ROCKETS } from './items.js';
import { THEME } from './theme.js';

const LEVEL_TEXT = {
  easy: ['Easy', 'They drive slowly and often miss.'],
  normal: ['Normal', 'A fair fight.'],
  hard: ['Hard', 'Quick drivers who seldom miss up close.'],
};
const KEY_TEXT = [
  [['W', 'A', 'S', 'D'], 'drive (or the arrow keys)'],
  [['Space'], 'hold in a turn to drift'],
  [['Click'], 'throw straight ahead, or use an item'],
  [['Mouse'], 'up or down: how far a paint bomb goes'],
  [['Q'], 'swap your two items (or right click)'],
  [['R'], 'reset the car when it is stuck'],
  [['M'], 'sound off and on'],
  [['Esc'], 'pause'],
];
const TOUCH_TEXT = [
  ['Left thumb', 'push the way you want to drive; pull down to reverse'],
  ['THROW', 'goes for the car with the ring round it'],
  ['DRIFT', 'hold it in a turn'],
  ['SWAP', 'your other item'],
  ['❚❚', 'pause; a stuck car can be reset there'],
];
const ROCKET_TEXT = 'chase a car: blast it, launch it, flip it or make it race off and crash';
const POWER_TEXT = {
  tyre: ['Tyre', 'rolls fast and bounces off walls'],
  magnet: ['Magnet', 'pulls a car to you'],
  paint: ['Paint bomb', 'covers their windscreen'],
  nitro: ['Nitro', 'a burst of speed; ram them with it'],
  shield: ['Shield', 'blocks hits for 5 seconds'],
  repair: ['Repair kit', 'heals 50, unless you are hit'],
};
const TIPS = [
  'A long drift gives a free boost when you let go. The yellow ramps lead to a jackpot on a roof.',
  'A rocket is after you? Turn hard, or get behind a container.',
  'Hurt? Hide behind a container before you use a repair kit.',
];
const CHOICE_TEXT = {
  isMuted: [[false, 'On'], [true, 'Off']],
  shake: CHOICES.shake.map((value) => [value, { full: 'Full', low: 'Low', off: 'Off' }[value]]),
  graphics: CHOICES.graphics.map((value) => [value, { auto: 'Auto', low: 'Low (faster)' }[value]]),
};

function make(tag, { text, className, children = [], ...rest } = {}) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  element.append(...children);
  return Object.assign(element, rest);
}

const find = (selector) => document.querySelector(selector);

function fillRules(icons) {
  find('#how .keys.touch-only').append(...TOUCH_TEXT.flatMap(([name, text]) => [
    make('dt', { children: [make('kbd', { text: name })] }), make('dd', { text }),
  ]));
  find('#how .keys.keys-only').append(...KEY_TEXT.flatMap(([keys, text]) => [
    make('dt', { children: keys.map((key) => make('kbd', { text: key })) }), make('dd', { text }),
  ]));
  const picture = (item) => {
    const image = make('img', { src: icons[item], alt: '' });
    image.style.background = THEME.items[item];
    return image;
  };
  find('#how .powers').append(
    make('dt', { className: 'rockets', children: ROCKETS.map(picture) }), make('dd', { text: `Rockets ${ROCKET_TEXT}` }),
    ...Object.entries(POWER_TEXT).flatMap(([item, [name, text]]) => [make('dt', { children: [picture(item), name] }), make('dd', { text })]),
  );
  find('#how .tips').append(...TIPS.map((text) => make('li', { text })));
}

/**
 * onLevel(level): start a match. onSettings(isSound): a setting was changed, isSound = one to be heard.
 * onPaint(paint): show this colour on the car; onWear(): the chosen colour changed.
 */
export function createMenu({ progress, icons, onLevel, onSettings, onPaint, onWear }) {
  const { settings } = progress;
  const form = find('#settings form');

  function showStars() {
    for (const element of document.querySelectorAll('.star-count')) element.textContent = `★ ${progress.stars}`;
  }

  function showLevels() {
    find('#levels .cards').replaceChildren(...LEVELS.map((level) => {
      const [name, text] = LEVEL_TEXT[level];
      const { played, won, best } = progress.records[level];
      const card = make('button', {
        type: 'button', className: `card ${level}`,
        children: [
          make('b', { text: name }), make('i', { text: '★'.repeat(STARS[level]) }), make('span', { text }),
          make('small', { text: played ? `Won ${won} of ${played} · Best: ${best} wrecked` : 'Not played yet' }),
        ],
      });
      if (level === progress.level) card.dataset.primary = '';
      card.addEventListener('click', () => onLevel(level));
      return card;
    }));
  }

  function fillSettings() {
    for (const [name, choices] of Object.entries(CHOICE_TEXT)) {
      form.querySelector(`[data-name=${name}]`).append(...choices.map(([value, text]) => {
        const input = make('input', { type: 'radio', name, value: String(value) });
        input.addEventListener('change', () => {
          settings[name] = value;
          onSettings(name === 'isMuted');
        });
        return make('label', { children: [input, make('span', { text })] });
      }));
    }
    for (const name of ['music', 'effects']) {
      form.elements[name].addEventListener('input', ({ target }) => {
        settings[name] = target.valueAsNumber / 100;
        settings.isMuted = false; // whoever moves this wants to hear it
        showSettings();
        onSettings(name === 'effects');
      });
    }
  }

  function showSettings() {
    for (const name of ['music', 'effects']) form.elements[name].value = Math.round(settings[name] * 100);
    for (const name of Object.keys(CHOICE_TEXT)) form.elements[name].value = String(settings[name]);
  }

  function showGarage(looksAt = progress.paint) {
    const { name } = THEME.carPaints[looksAt];
    const isOpen = isUnlocked(progress, looksAt);
    const missing = PAINT_STARS[looksAt] - progress.stars;
    find('#garage .paint-name').textContent = isOpen ? name : `${name}: ${missing} more ★ to go`;
    find('#garage .paints').replaceChildren(...THEME.carPaints.map(({ name: label, paint, stripe }, i) => {
      const button = make('button', { type: 'button', title: label, text: isUnlocked(progress, i) ? '' : `★ ${PAINT_STARS[i]}` });
      button.setAttribute('aria-label', label);
      button.style.setProperty('--paint', paint);
      button.style.setProperty('--stripe', stripe);
      button.classList.toggle('locked', !isUnlocked(progress, i));
      button.classList.toggle('worn', i === progress.paint);
      button.classList.toggle('seen', i === looksAt);
      button.addEventListener('click', () => {
        if (isUnlocked(progress, i)) {
          progress.paint = i;
          onWear();
        }
        showGarage(i);
      });
      return button;
    }));
    onPaint(looksAt);
  }

  fillRules(icons);
  fillSettings();
  const onOpen = { levels: showLevels, settings: showSettings, garage: () => showGarage() };
  return {
    /** Brings a screen up to date as it opens. */
    refresh(id) {
      showStars();
      onOpen[id]?.();
    },
  };
}
