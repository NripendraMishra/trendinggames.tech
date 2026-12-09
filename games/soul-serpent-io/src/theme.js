// The two looks of the game: Soul Serpent .io (horror, the main one: a graveyard at night) and
// Snake Mela .io (classic: a village fair ground). Gameplay is the same in both. index.html sets
// <html data-theme="horror">, classic/index.html sets data-theme="classic"; everything else is shared code.
// COL = colours, TXT = words. Both themes must have the same keys.
// Step 1 colours are placeholders; the real looks come in step 6 (horror) and with it the classic one.

export const HORROR = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'horror';

const CLASSIC = {
  col: {
    ground: '#e9c98a',
    groundDot: '#d9b373',
    outside: '#b98a4e',
    edge: '#b5452b',
    // the player's snake: body stripes, head, eyes
    snake: ['#f06b3c', '#ffd25a'],
    snakeHead: '#f06b3c',
    eye: '#ffffff',
    pupil: '#1c1410',
    food: ['#ff5d7a', '#ffb02e', '#7ad35b', '#3fb6ff', '#c77dff', '#ffffff'],
    foodGlow: null,
    hud: '#3a2414',
  },
  txt: {
    name: 'Snake Mela .io',
    length: 'Length',
    saveKey: 'snakeMela.progress.v1',
  },
};

const HORROR_LOOK = {
  col: {
    ground: '#12161b',
    groundDot: '#1d242c',
    outside: '#07080a',
    edge: '#6e1c1c',
    snake: ['rgba(175,225,255,0.85)', 'rgba(120,170,205,0.85)'],
    snakeHead: 'rgba(200,238,255,0.95)',
    eye: '#d8fff4',
    pupil: '#3cffb0',
    food: ['#7cf5ff', '#9dffcf', '#d7b8ff', '#ffffff'],
    foodGlow: 'rgba(120,240,255,0.25)',
    hud: '#c9d6e0',
  },
  txt: {
    name: 'Soul Serpent .io',
    length: 'Length',
    saveKey: 'soulSerpent.progress.v1',
  },
};

const THEME = HORROR ? HORROR_LOOK : CLASSIC;
export const COL = THEME.col;
export const TXT = THEME.txt;
