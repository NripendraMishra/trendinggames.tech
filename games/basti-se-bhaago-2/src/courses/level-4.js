// Level 4, Toota pul: three times the road parts, and one of the two ends on a bridge that has come down. Naina calls from
// that one. Her wet footprints cross the road before each fork, and her feet are on backwards: the right road is the one her
// toes point away from.

import { WORDS } from '../words.js';

const { name, lines: said } = WORDS.levels[3];
const OPEN = { gorge: 'none', edge: 'open' }; // rock on both sides
const WOODS = { gorge: 'none', edge: 'open', forest: true };
const PARTS = { ...OPEN, length: 45, turn: 35, rise: 0 }; // the two roads leave a fork as each other's mirror image
const LEFT = { ...PARTS, turn: 35 };
const RIGHT = { ...PARTS, turn: -35 };

/** The road to the broken bridge. first: how it leaves the fork. lines: what is heard on it, in metres from the fork. */
const toBrokenBridge = (at, first, lines) => ({
  sections: [
    first,
    { ...OPEN, length: 40, turn: 0, rise: 0 },
    { length: 30, turn: 0, rise: 0, gorge: 'both', edge: 'parapet' },
    { length: 60, turn: 0, rise: 0, gorge: 'both', edge: 'bridge', bridge: true },
    { length: 80, turn: 0, rise: 0, gorge: 'both', edge: 'parapet' },
  ],
  breaksAt: 135,
  // the lights die with the bridge still out of sight. When they are back for good, so is its end
  naina: { speed: 9.6, visits: [{ kind: 'ahead', at: at + 86, vanishes: true }] },
  cues: [{ at: at + 48, name: 'giggle' }],
  hushes: [{ from: at + 62, to: at + 86 }],
  lines: lines.map((line) => ({ ...line, from: at + line.from, to: at + line.to })),
});

export const level4 = {
  name,
  night: 'black',
  haze: 0.016,
  naina: {
    speed: 9.4, // m/s
    visits: [
      { kind: 'stand', at: 150, offset: 2.8, vanishes: true }, // she walks off ahead, towards the fork
      { kind: 'sideWindow', at: 330 }, // the right road, and she is at the window all the same
      { kind: 'stand', at: 520, offset: -1.2 },
      { kind: 'beside', at: 618, side: 1 },
      { kind: 'ahead', at: 882 }, // past the second fork
      { kind: 'stand', at: 1062, offset: 1.4 },
      { kind: 'beside', at: 1180, side: -1, beyond: 1.8 },
      { kind: 'backSeat', at: 1436 },
      { kind: 'stand', at: 1540, offset: 1.5 }, // in the middle of the bridge that still holds
      { kind: 'glass', at: 1650, gap: 30 },
    ],
  },
  animals: [
    { kind: 'kakar', at: 96, side: -1, margin: 4 },
    { kind: 'dogs', at: 432, side: -1 },
    { kind: 'bats', at: 572 },
    { kind: 'kakar', at: 985, side: 1, margin: 5 },
    { kind: 'bats', at: 1498 }, // up from under the bridge
  ],
  // recordings that lead up to what comes next: the scare itself cuts them off. Before a fork she is heard from the wrong road
  cues: [
    { at: 40, name: 'cry' },
    { at: 206, name: 'laugh-far', pan: -0.9 }, // from the wrong road
    { at: 300, name: 'knock' },
    { at: 480, name: 'whispers' },
    { at: 760, name: 'cry', pan: 0.9 },
    { at: 1010, name: 'bell' },
    { at: 1130, name: 'whispers' },
    { at: 1310, name: 'cry', pan: -0.9 },
    { at: 1600, name: 'drawn-in' },
  ],
  hushes: [{ from: 862, to: 882 }, { from: 1630, to: 1650 }],
  lines: [
    { from: 10, to: 62, speaker: 'radio', text: said.forks },
    { from: 190, to: 250, speaker: 'driver', text: said.wetFeet },
    { from: 350, to: 392, speaker: 'driver', text: said.rightRoad },
    { from: 742, to: 806, speaker: 'nainaOnRadio', text: said.turnRight },
    { from: 1292, to: 1362, speaker: 'nainaOnRadio', text: said.homeIsLeft },
    { from: 1465, to: 1500, speaker: 'driver', text: said.anotherBridge },
    { from: 1590, to: 1640, speaker: 'driver', text: said.across },
  ],
  // at: where the road parts. side: of the wrong one (-1 left, 1 right). trails: metres before the fork at which her footprints cross the road. walks: they come while one looks
  forks: [
    {
      at: 260, side: -1, trails: [62, 46, 30, 16], walks: true,
      way: toBrokenBridge(260, LEFT, [{ from: 46, to: 78, speaker: 'driver', text: said.whichWay }]),
    },
    {
      at: 815, side: 1, trails: [60, 42, 24],
      way: toBrokenBridge(815, RIGHT, [{ from: 46, to: 78, speaker: 'nainaOnRadio', text: said.aLittleFurther }]),
    },
    {
      at: 1370, side: -1, trails: [38],
      way: toBrokenBridge(1370, LEFT, [{ from: 46, to: 78, speaker: 'nainaOnRadio', text: said.youDidNotStop }]),
    },
  ],
  rocks: [{ s: 1165, offset: -3.2, size: 0.5 }],
  fallenTrees: [{ s: 700, side: -1, to: -0.6 }],
  keepsake: { kind: 'chitthi', s: 950, offset: 2.8, says: { speaker: 'naina', text: said.chitthi } }, // past the second fork, where the kakar comes from
  milestones: [{ s: 30, number: 37 }, { s: 1030, number: 36 }],
  sights: [0, 180, 320, 500, 640, 740, 870, 1000, 1180, 1290, 1440, 1600], // where the J key jumps to
  sections: [
    { length: 70, turn: 0, rise: 3, gorge: 'right', edge: 'parapet' },
    { length: 90, turn: 40, rise: 3, gorge: 'right', edge: 'barrier' },
    { ...OPEN, length: 100, turn: 0, rise: 0 },
    RIGHT, // the first fork: the wrong road goes left
    { ...OPEN, length: 60, turn: 0, rise: 1 },
    { length: 110, turn: 30, rise: 4, gorge: 'right', edge: 'barrier' },
    { length: 120, turn: -40, rise: 3, gorge: 'right', edge: 'parapet' },
    { ...WOODS, length: 130, turn: 20, rise: 2 },
    { ...OPEN, length: 90, turn: 0, rise: 0 },
    LEFT, // the second: the wrong one goes right
    { ...OPEN, length: 60, turn: 0, rise: 1 },
    { length: 120, turn: -45, rise: -3, gorge: 'left', edge: 'barrier' },
    { length: 110, turn: 40, rise: -3, gorge: 'left', edge: 'parapet' },
    { ...WOODS, length: 130, turn: -30, rise: -1 },
    { ...OPEN, length: 90, turn: 0, rise: 0 },
    RIGHT, // the third: the wrong one goes left
    { ...OPEN, length: 50, turn: 0, rise: 0 },
    { length: 30, turn: 0, rise: 0, gorge: 'both', edge: 'parapet' },
    { length: 80, turn: 0, rise: 0, gorge: 'both', edge: 'bridge', bridge: true },
    { length: 30, turn: 0, rise: 0, gorge: 'both', edge: 'parapet' },
    { ...OPEN, length: 130, turn: 0, rise: 1 },
    { ...OPEN, length: 90, turn: 20, rise: 1 },
  ],
};
