// The two looks of the game: Soul Serpent .io (horror, the main one: a graveyard at night) and
// Snake Mela .io (classic: a village fair ground). Gameplay is the same in both. index.html sets
// <html data-theme="horror">, classic/index.html sets data-theme="classic"; everything else is shared code.
// COL = colours, TXT = words. Both themes must have the same keys.

export const HORROR = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'horror';

const CLASSIC = {
  col: {
    ground: '#f0d49c',
    groundDot: '#dcb877', // sand speckles
    outside: '#5f9a3c', // grass around the fair ground
    outsideDot: '#4d8530',
    edge: '#8a5a2b', // the rope fence
    shadow: 'rgba(80,40,10,0.18)', // under the snakes
    puff: 'rgba(222,186,124,0.9)', // dust behind a boosting snake
    // the fair: rangoli on the ground, bunting with lights on the fence, stalls outside
    decor: {
      rangoli: ['#ff4d6d', '#ffd23f', '#2ec4b6', '#5b8cff', '#c86bfa', '#ffffff', '#ff8c42'],
      bunting: ['#ff4d6d', '#ffd23f', '#2ec4b6', '#5b8cff', '#ff8c42'],
      bulb: '#fff1a8',
      post: '#6b4423',
      stalls: [
        ['#e63946', '#fff4e0'],
        ['#ffb703', '#fff4e0'],
        ['#2a9d8f', '#fff4e0'],
        ['#7b2cbf', '#ffd60a'],
        ['#ef476f', '#ffd166'],
      ],
      wood: '#9c6b3c',
    },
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
    skull: null, // classic heads are beads with eyes
    eye: '#ffffff',
    pupil: '#1c1410',
    // small food = marigold flowers (petal, centre); big food = laddoos; drops = shiny beads in these colours
    petals: [
      ['#ff9f1c', '#c4500b'],
      ['#ffd23f', '#d97a00'],
      ['#ff7b00', '#a33b00'],
    ],
    laddoo: '#f6a33c',
    food: ['#ff5d7a', '#ffb02e', '#7ad35b', '#3fb6ff', '#c77dff', '#ffffff'],
    foodGlow: null,
    hud: '#3a2414',
    // screens
    dim: 'rgba(60,30,10,0.45)',
    panel: 'rgba(255,248,232,0.96)',
    panelLine: '#e0b97a',
    panelText: '#3a2414',
    soft: '#8a6a4a',
    hint: '#fff1d6', // small words straight on the dimmed arena (no panel)
    title: '#f06b3c',
    titleShadow: '#7a2a10',
    good: '#2b9a5b',
    bad: '#c8402a',
    button: '#ffcf3a',
    buttonLine: '#c98a1a',
    buttonText: '#3a2414',
    buttonSoft: '#fff1d6',
    buttonSoftLine: '#d8b27a',
    buttonSoftText: '#3a2414',
  },
  txt: {
    name: 'Snake Mela .io',
    tagline: 'Eat the sweets, grow long, cut off the other snakes!',
    length: 'Length',
    saveKey: 'snakeMela.progress.v1',
    lost: 'OUT!',
    deathWords: {
      body: 'You ran into another snake.',
      head: 'A bigger snake hit you head on.',
      wall: 'You hit the edge of the arena.',
    },
  },
};

const HORROR_LOOK = {
  col: {
    ground: '#1c231c', // wet graveyard earth
    groundDot: '#283226',
    outside: '#121519',
    outsideDot: '#1a1e23',
    edge: '#24272c', // the iron fence's base
    shadow: 'rgba(0,0,0,0.45)',
    puff: 'rgba(170,215,235,0.6)', // mist behind a boosting serpent
    // the graveyard: graves, bones and candles on the earth, an iron fence with a red glow, dead trees and tombs outside
    decor: {
      stone: ['#7a7f86', '#6b7077', '#8a8e92', '#5f646b'],
      moss: '#3c5a2c',
      dirt: 'rgba(40,30,22,0.8)',
      bone: '#cfc8b0',
      candle: '#e9dfc0',
      flame: '#ffb347',
      iron: '#1c1e22',
      ironTop: '#5d6168',
      warn: 'rgba(200,20,20,', // the red glow inside the fence, alpha added live
      tree: '#040505',
      tomb: ['#2c3035', '#3a3f45'],
      fog: 'rgba(190,205,215,',
    },
    // serpent looks: [stripe A, stripe B, glow / eyes]; look 0 = the player. Spirit colours on a dark ground.
    snakes: [
      ['#7fe3ff', '#2f7c9c', '#a8f0ff'],
      ['#9dff8a', '#2f7a3a', '#c4ffb4'],
      ['#c49bff', '#5a3a99', '#ddc4ff'],
      ['#ff5c5c', '#7a1a1a', '#ff8a8a'],
      ['#ffd36b', '#8a5a14', '#ffe39a'],
      ['#ff7ad9', '#7a2a66', '#ffa6e6'],
      ['#e8e6d8', '#6a6658', '#ffffff'],
      ['#5cffd6', '#1d6b5c', '#9affe6'],
    ],
    skull: '#ddd5bd',
    eye: '#d8fff4',
    pupil: '#3cffb0',
    petals: null, // souls, not flowers
    laddoo: null,
    food: ['#7cf5ff', '#9dffcf', '#d7b8ff', '#ffffff'],
    foodGlow: 'rgba(120,240,255,0.25)',
    hud: '#c9d6e0',
    // screens
    dim: 'rgba(0,0,0,0.6)',
    panel: 'rgba(14,18,24,0.95)',
    panelLine: '#3a4552',
    panelText: '#d4e0ea',
    soft: '#7d8b97',
    hint: '#8d9aa6',
    title: '#bff4ff',
    titleShadow: '#5a0f0f',
    good: '#6ff0b0',
    bad: '#ff5a5a',
    button: '#8e1d1d',
    buttonLine: '#3e0909',
    buttonText: '#f6e8e8',
    buttonSoft: '#1c232c',
    buttonSoftLine: '#3a4552',
    buttonSoftText: '#c9d6e0',
  },
  txt: {
    name: 'Soul Serpent .io',
    tagline: 'Eat the souls. Grow. Cut off the other serpents.',
    length: 'Length',
    saveKey: 'soulSerpent.progress.v1',
    lost: 'LOST',
    deathWords: {
      body: "Another serpent's coils took your soul.",
      head: 'A bigger serpent swallowed you whole.',
      wall: 'The iron fence of the dead caught you.',
    },
  },
};

const THEME = HORROR ? HORROR_LOOK : CLASSIC;
export const COL = THEME.col;
export const TXT = THEME.txt;

/**
 * A snake's colours [stripe A, stripe B, head]. Players (look 0 to players - 1) own their looks; bots share the
 * rest, so no bot ever wears a player's colours however many snakes there are.
 */
export function looksOf(snake, players) {
  const n = COL.snakes.length;
  if (snake.look < players) return COL.snakes[snake.look % n];
  return COL.snakes[players + ((snake.look - players) % (n - players))];
}
