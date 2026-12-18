// Level 5, Chhoda hua hill station: the tank is nearly empty and the petrol goes by the second. The only pump is in a town
// that everybody has left: down its winding streets and past a fork. Whoever gets there has to stand still while it fills.
// And an old newspaper knows the car.

import { WORDS } from '../words.js';

const { name, missions, lines: said } = WORDS.levels[4];
const OPEN = { gorge: 'none', edge: 'open' }; // rock on both sides
const WOODS = { gorge: 'none', edge: 'open', forest: true };
const TOWN = { gorge: 'none', edge: 'open', town: true, rise: 0 };
const PARTS = { ...OPEN, length: 45, rise: 0 }; // the two roads leave the fork as each other's mirror image
const FORK = 695;
const ROCKFALL = FORK + 190;

export const level5 = {
  name,
  night: 'black',
  haze: 0.015,
  missions,
  fuel: {
    start: 0.15, pump: 905, side: -1, pace: 11.5, spare: 10, coughs: [330, 560, 660, 780, 855], gap: 34,
    says: { speaker: 'driver', text: said.pumpStarts },
  },
  town: {
    from: 336, to: 1010,
    yards: [
      { from: 425, to: 462, side: 1 }, // inside a bend the fronts would stand in each other
      { from: 470, to: 572, side: 1 }, // the hotel's
      { from: 512, to: 556, side: -1 },
      { from: 606, to: 780, side: 1 }, { from: 644, to: 780, side: -1 }, // the rock cut with the fork
      { from: 782, to: 808, side: -1 },
      { from: 820, to: 856, side: 1 },
      { from: 958, to: 1010, side: 1 },
    ],
    rattles: [{ from: 384, to: 452 }],
    hotel: { s: 534, side: 1, beyond: 13, turn: 0.75, wakesAt: 462 }, // turn: radians from the road towards whoever comes
  },
  naina: {
    speed: 10.1, // m/s
    visits: [
      { kind: 'stand', at: 105, offset: 1.6, vanishes: true }, // past the first bend
      { kind: 'beside', at: 150, side: 1 },
      { kind: 'stand', at: 352, offset: 1.3 }, // round the bend, at the first houses
      { kind: 'sideSeat', at: 575 },
      { kind: 'stand', at: 815, offset: 1.6 }, // between the shops, and then she comes after the car to the pump
      { kind: 'glass', at: 1020, waits: 6, gap: 32 }, // as the newspaper is torn away
      { kind: 'stand', at: 1195, offset: 1.3 },
      { kind: 'beside', at: 1285, side: -1, beyond: 1.8 },
      { kind: 'ahead', at: 1440 },
      { kind: 'backSeat', at: 1600 },
    ],
  },
  animals: [
    { kind: 'kakar', at: 62, side: -1, margin: 4 },
    { kind: 'dogs', at: 590, side: -1 }, // what is left of the town's own
    { kind: 'bats', at: 1135 },
    { kind: 'kakar', at: 1530, side: 1, margin: 5 },
  ],
  gusts: [{ at: 1020, paper: 'news' }],
  // recordings that lead up to what comes next: the scare itself cuts them off
  cues: [
    { at: 30, name: 'cry' },
    { at: 290, name: 'whispers' },
    { at: 366, name: 'knock', pan: 0.7 }, // from inside a shut shop
    { at: 440, name: 'bell', pan: 0.6 }, // at the hotel's desk
    { at: 640, name: 'laugh-far', pan: 0.9 }, // from the wrong road
    { at: 745, name: 'giggle', pan: -0.7 },
    { at: 1000, name: 'whispers' },
    { at: 1235, name: 'laugh-far' },
    { at: 1400, name: 'drawn-in' },
    { at: 1570, name: 'cry' },
  ],
  hushes: [{ from: 370, to: 384 }, { from: 450, to: 462 }, { from: 1424, to: 1440 }],
  lines: [
    { from: 10, to: 60, speaker: 'driver', text: said.petrolLow },
    { from: 245, to: 300, speaker: 'radio', text: said.whereThePumpIs },
    { from: 456, to: 490, speaker: 'driver', text: said.whoWasInside },
    { from: 550, to: 578, speaker: 'driver', text: said.emptyHotel },
    { from: 652, to: 690, speaker: 'nainaOnRadio', text: said.quickerRight },
    { from: 838, to: 880, speaker: 'driver', text: said.pumpLight },
    { from: 925, to: 965, speaker: 'driver', text: said.go },
    { from: 1084, to: 1140, speaker: 'driver', text: said.thatPhoto },
    { from: 1225, to: 1265, speaker: 'nainaOnRadio', text: said.recognised },
    { from: 1490, to: 1526, speaker: 'driver', text: said.boughtUsed },
  ],
  // the petrol board shows the right way. The other road goes to a quarry, and the hill has come down on it
  forks: [
    {
      at: FORK, side: 1, board: 'petrol',
      way: {
        sections: [{ ...PARTS, turn: -35 }, { ...OPEN, length: 80, turn: -25, rise: 1 }, { ...OPEN, length: 160, turn: 0, rise: 1 }],
        rocks: [-4.2, -2.5, -0.8, 0.9, 2.6, 4.3].map((offset, i) => ({ s: ROCKFALL + (i % 2) * 0.7, offset, size: 1 })),
        naina: { speed: 10, visits: [{ kind: 'ahead', at: FORK + 120 }] },
        cues: [{ at: FORK + 60, name: 'giggle' }],
        hushes: [{ from: FORK + 104, to: FORK + 120 }],
        lines: [{ from: FORK + 46, to: FORK + 90, speaker: 'driver', text: said.noLightHere }],
      },
    },
  ],
  wrecks: [{ s: 428, offset: 1.9 }, { s: 618, offset: -2.2 }, { s: 1245, offset: 2 }, { s: 1500, offset: -2.1 }], // left standing, each just round a bend
  carts: [{ s: 478, offset: -2.2 }, { s: 548, offset: 2 }, { s: 762, offset: 1.9 }, { s: 985, offset: 2 }, { s: 1400, offset: -2.1 }, { s: 1556, offset: -2.1 }],
  rocks: [{ s: 1178, offset: 2.4, size: 0.55 }],
  boards: [{ s: 318, side: -1, kind: 'town' }, { s: 356, side: -1, kind: 'petrol' }, { s: 800, side: 1, kind: 'petrol' }, { s: 873, side: -1, kind: 'petrol' }],
  keepsake: { kind: 'photo', s: 785, offset: 0.7, says: { speaker: 'naina', text: said.photo } }, // behind a handcart
  milestones: [{ s: 24, number: 35 }, { s: 1110, number: 34 }],
  sights: [0, 100, 290, 350, 440, 500, 580, 660, 740, 830, 1010, 1130, 1230, 1400, 1500], // where the J key jumps to
  sections: [
    { length: 50, turn: 0, rise: 3, gorge: 'right', edge: 'parapet' },
    { length: 70, turn: 75, rise: 3, gorge: 'right', edge: 'barrier' },
    { ...WOODS, length: 160, turn: -30, rise: 2 },
    { ...OPEN, length: 45, turn: -95, rise: 0 },
    { ...OPEN, length: 35, turn: 0, rise: 0 },
    { ...TOWN, length: 55, turn: 75 }, // the shops
    { ...TOWN, length: 50, turn: -85 },
    { ...TOWN, length: 40, turn: 0 },
    { ...TOWN, length: 55, turn: 95 }, // the hotel stands in the bend, before the car's eyes
    { ...TOWN, length: 45, turn: 0 },
    { ...TOWN, length: 45, turn: -130 }, // and back on itself
    { ...OPEN, length: 45, turn: 0, rise: 0 },
    { ...PARTS, turn: 35 }, // the fork: the wrong road goes right
    { ...OPEN, length: 30, turn: 0, rise: 0 },
    { ...TOWN, length: 45, turn: 60 },
    { ...TOWN, length: 45, turn: -80 },
    { ...TOWN, length: 90, turn: 12 }, // the pump
    { ...TOWN, length: 50, turn: -85 },
    { ...OPEN, length: 120, turn: 20, rise: 0 }, // the newspaper
    { length: 45, turn: 110, rise: -3, gorge: 'right', edge: 'barrier' }, // and down the ghat
    { length: 60, turn: -60, rise: -4, gorge: 'left', edge: 'parapet' },
    { length: 45, turn: -115, rise: -3, gorge: 'left', edge: 'barrier' },
    { ...WOODS, length: 150, turn: 25, rise: -1 },
    { length: 60, turn: 70, rise: -3, gorge: 'right', edge: 'parapet' },
    { length: 45, turn: -100, rise: -3, gorge: 'left', edge: 'barrier' },
    { length: 60, turn: 60, rise: -2, gorge: 'left', edge: 'parapet' },
    { ...OPEN, length: 110, turn: -45, rise: 0 },
    { ...OPEN, length: 110, turn: 20, rise: 0 },
  ],
};
