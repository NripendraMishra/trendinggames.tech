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
    // snake looks: [stripe A, stripe B, head]; look 0 = the player
    snakes: [
      ['#f06b3c', '#ffd25a', '#f06b3c'],
      ['#3a86ff', '#8ec5ff', '#3a86ff'],
      ['#2bb673', '#b6f08a', '#2bb673'],
      ['#9b5de5', '#f3c4fb', '#9b5de5'],
      ['#e63946', '#ffffff', '#e63946'],
      ['#ff8fab', '#ffe5ec', '#ff6f91'],
      ['#00b4d8', '#ffd166', '#0096c7'],
      ['#6a4c93', '#ffca3a', '#6a4c93'],
    ],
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
    snakes: [
      ['rgba(175,225,255,0.85)', 'rgba(120,170,205,0.85)', 'rgba(200,238,255,0.95)'],
      ['rgba(150,255,190,0.75)', 'rgba(90,190,130,0.75)', 'rgba(185,255,210,0.9)'],
      ['rgba(210,170,255,0.75)', 'rgba(140,100,200,0.75)', 'rgba(225,195,255,0.9)'],
      ['rgba(255,140,140,0.7)', 'rgba(170,70,70,0.75)', 'rgba(255,175,175,0.9)'],
      ['rgba(230,230,215,0.75)', 'rgba(150,150,135,0.75)', 'rgba(245,245,230,0.9)'],
      ['rgba(255,210,130,0.7)', 'rgba(180,130,60,0.75)', 'rgba(255,225,160,0.9)'],
    ],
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
