// Level 6, Aakhri utraai: the last way down. The brakes fail, and the car goes faster by itself: only the heaps of gravel at
// the road's edge and the hillside slow it. And she sits next to the driver: whose car was this?

import { WORDS } from '../words.js';

const { name, missions, lines: said } = WORDS.levels[5];
const OPEN = { gorge: 'none', edge: 'open' }; // rock on both sides
const WOODS = { gorge: 'none', edge: 'open', forest: true };
const RIGHT = { gorge: 'right', edge: 'barrier' };
const LEFT = { gorge: 'left', edge: 'barrier' };

export const level6 = {
  name,
  night: 'black',
  haze: 0.013,
  missions,
  brakes: {
    failAt: 268,
    heaps: [
      { s: 322, side: 1 }, { s: 425, side: -1 }, { s: 540, side: 1 }, { s: 655, side: 1 }, { s: 765, side: -1 }, { s: 900, side: -1 },
      { s: 1045, side: 1 }, { s: 1270, side: -1 }, { s: 1385, side: 1 }, { s: 1500, side: -1 }, { s: 1592, side: -1 },
      { s: 1690, side: 1 }, { s: 1780, side: 1 }, { s: 1925, side: -1 },
    ],
  },
  naina: {
    speed: 11.6, // m/s: nobody runs like this
    visits: [
      { kind: 'stand', at: 130, offset: 1.5, vanishes: true },
      { kind: 'fake', at: 178 },
      { kind: 'rides', at: 350, says: { speaker: 'naina', text: said.whoSoldIt } },
      { kind: 'stand', at: 590, offset: 1.4 },
      { kind: 'wheel', at: 715, side: 1 },
      { kind: 'ahead', at: 1010 },
      { kind: 'beside', at: 1268, side: 1 },
      { kind: 'glass', at: 1420 },
      { kind: 'wheel', at: 1525, side: 1 },
      { kind: 'stand', at: 1720, offset: -1.5 },
      { kind: 'seatScream', at: 1855 },
      { kind: 'backSeat', at: 2070 },
    ],
  },
  animals: [
    { kind: 'kakar', at: 78, side: -1, margin: 4 },
    { kind: 'boulder', at: 500, side: 1, margin: 9 }, // the hillside comes down after the car
    { kind: 'boulder', at: 905, side: -1, margin: 9 },
    { kind: 'bats', at: 1125 },
    { kind: 'boulder', at: 1610, side: -1, margin: 9 },
    { kind: 'boulder', at: 1765, side: 1, margin: 8 },
    { kind: 'dogs', at: 2015, side: -1 },
  ],
  // recordings that lead up to what comes next: the scare itself cuts them off
  cues: [
    { at: 34, name: 'cry' },
    { at: 215, name: 'whispers' },
    { at: 455, name: 'laugh-far' },
    { at: 660, name: 'giggle', pan: -0.8 }, // from the seat beside
    { at: 960, name: 'bell' },
    { at: 1180, name: 'whispers' },
    { at: 1365, name: 'drawn-in' },
    { at: 1495, name: 'giggle', pan: -0.8 },
    { at: 1660, name: 'cry' },
    { at: 1820, name: 'breath-left' },
    { at: 1960, name: 'whispers' },
  ],
  hushes: [{ from: 252, to: 268 }, { from: 992, to: 1010 }, { from: 1838, to: 1855 }],
  lines: [
    { from: 10, to: 62, speaker: 'driver', text: said.downAndHome },
    { from: 178, to: 232, speaker: 'radio', text: said.steepRoad },
    { from: 270, to: 298, speaker: 'driver', text: said.noBrakes },
    { from: 299, to: 345, speaker: 'driver', text: said.gravel },
    { from: 475, to: 530, speaker: 'driver', text: said.itWasCheap },
    { from: 760, to: 815, speaker: 'driver', text: said.letGoOfTheWheel },
    { from: 1090, to: 1150, speaker: 'nainaOnRadio', text: said.whyCheap },
    { from: 1300, to: 1360, speaker: 'driver', text: said.sameCar },
    { from: 1925, to: 1985, speaker: 'driver', text: said.uphill },
  ],
  // finish: where the drive ends and the ending takes over. stop: where the car comes to stand; beyondHome: where it goes by itself in the other one; gate: in the secret ending it goes on to here, beside the yard. The house, metres past the road's edge
  home: { finish: 2155, stop: 2184, gate: 2210, beyondHome: 2300, s: 2212, side: -1, beyond: 8.5, turn: 0.24 },
  wrecks: [{ s: 1345, offset: 2.1 }],
  rocks: [{ s: 985, offset: 2.5, size: 0.5 }],
  milestones: [{ s: 30, number: 3 }, { s: 1070, number: 2 }, { s: 2010, number: 1 }],
  sights: [0, 180, 250, 400, 560, 690, 860, 1000, 1200, 1400, 1510, 1700, 1840, 1980], // where the J key jumps to
  sections: [
    { ...RIGHT, length: 60, turn: 0, rise: 0, edge: 'parapet' },
    { ...RIGHT, length: 80, turn: 55, rise: -4 },
    { ...RIGHT, length: 90, turn: -60, rise: -4, edge: 'parapet' },
    { ...WOODS, length: 190, turn: 30, rise: -5 }, // the brakes
    { ...LEFT, length: 80, turn: -75, rise: -6 },
    { ...LEFT, length: 90, turn: 65, rise: -6, edge: 'parapet' },
    { ...LEFT, length: 70, turn: -80, rise: -6 },
    { ...RIGHT, length: 120, turn: 10, rise: -6, edge: 'parapet' },
    { ...RIGHT, length: 80, turn: 110, rise: -6 },
    { ...RIGHT, length: 25, turn: 0, rise: -5 },
    { ...RIGHT, length: 45, turn: 0, rise: -5, edge: 'open' },
    { ...RIGHT, length: 75, turn: -115, rise: -6 },
    { ...OPEN, length: 100, turn: 15, rise: -4 },
    { ...LEFT, length: 70, turn: 100, rise: -6 },
    { ...LEFT, length: 70, turn: -110, rise: -6, edge: 'parapet' },
    { ...WOODS, length: 170, turn: -30, rise: -4 },
    { ...RIGHT, length: 75, turn: 120, rise: -6 },
    { ...RIGHT, length: 110, turn: 0, rise: -6, edge: 'parapet' },
    { ...RIGHT, length: 70, turn: -115, rise: -6, edge: 'open' },
    { ...LEFT, length: 100, turn: 40, rise: -6 },
    { ...LEFT, length: 65, turn: 110, rise: -6, edge: 'parapet' },
    { ...OPEN, length: 130, turn: -25, rise: -5 },
    { ...OPEN, length: 150, turn: -40, rise: 6 }, // and at last it goes up
    { ...OPEN, length: 55, turn: 0, rise: 0 },
    // the drive is over here. The rest belongs to the ending: level ground with the house, and the valley in which the sun rises
    { ...RIGHT, length: 80, turn: 0, rise: 0, edge: 'parapet', town: true },
    { ...RIGHT, length: 80, turn: 50, rise: 3, edge: 'parapet' },
  ],
};
