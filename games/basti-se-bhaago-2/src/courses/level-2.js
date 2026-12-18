// Level 2, Deodar ka jungle: black woodland on both sides, thick haze, trees fallen over the road, and Naina
// running beside the car between the trunks.

import { WORDS } from '../words.js';

const { name, lines: said } = WORDS.levels[1];
const WOODS = { gorge: 'none', edge: 'open', forest: true };
const HAIRPIN = { length: 23, rise: 3.5, edge: 'parapet', turn: 86 }; // half of one: a 15 m radius

export const level2 = {
  name,
  night: 'black',
  haze: 0.018, // how thick: a level without its own has its night's
  naina: {
    speed: 9.2, // m/s
    visits: [
      { kind: 'fake', at: 62 },
      { kind: 'beside', at: 165, side: -1 }, // what the deer ran from
      { kind: 'stand', at: 290, offset: 1.2 }, // out of the trees, onto the road ahead
      { kind: 'sideWindow', at: 470 }, // just past the fallen tree, when that seems to be over
      { kind: 'beside', at: 545, side: 1 },
      { kind: 'stand', at: 845, offset: -3.2 },
      { kind: 'beside', at: 955, side: -1, beyond: 1.8 }, // on this side of the trunks now, right at the road
      { kind: 'stand', at: 1140, offset: -1.7 }, // in the car's own lane
      { kind: 'ahead', at: 1290 }, // past the last fallen tree
      { kind: 'glass', at: 1440, gap: 24 }, // the driver has just said that the jungle is over
    ],
  },
  animals: [
    { kind: 'kakar', at: 128, side: -1, margin: 5 },
    { kind: 'dogs', at: 368, side: -1 },
    { kind: 'bats', at: 742 }, // along the gorge
  ],
  // recordings that lead up to what comes next: the scare itself cuts them off
  cues: [
    { at: 74, name: 'whispers' }, // from the trees
    { at: 436, name: 'knock' },
    { at: 640, name: 'whispers' }, // on the radio, with her words
    { at: 678, name: 'cry' }, // loudest where she stands by the road
    { at: 883, name: 'false-alarm' }, // in Level 1 nothing came of it. Here she does
    { at: 1156, name: 'bell' },
    { at: 1350, name: 'laugh-far' },
  ],
  // stretches on which all goes quiet. None before the last scare: nothing must give it away
  hushes: [{ from: 444, to: 470 }, { from: 1264, to: 1290 }],
  lines: [
    { from: 10, to: 60, speaker: 'radio', text: said.fog },
    { from: 130, to: 160, speaker: 'driver', text: said.deer },
    { from: 182, to: 238, speaker: 'driver', text: said.runsAlong },
    { from: 388, to: 426, speaker: 'driver', text: said.fallenTree },
    { from: 640, to: 705, speaker: 'nainaOnRadio', text: said.nobodyStopped },
    { from: 708, to: 738, speaker: 'driver', text: said.radioWasOff },
    { from: 1388, to: 1438, speaker: 'driver', text: said.outOfTheWoods },
  ],
  fallenTrees: [ // side: where the root is (-1 left). to: the offset the tip reaches
    { s: 435, side: -1, to: 0 },
    { s: 905, side: 1, to: 0.3 },
    { s: 1245, side: -1, to: -0.7 },
  ],
  keepsake: { kind: 'chunri', s: 921, offset: 1.2, says: { speaker: 'naina', text: said.chunri } }, // torn off behind the fallen tree
  rocks: [{ s: 632, offset: -3.1, size: 0.5 }],
  milestones: [{ s: 45, number: 42 }, { s: 1045, number: 41 }],
  sights: [0, 160, 280, 400, 540, 680, 820, 1000, 1220, 1400], // where the J key jumps to
  sections: [
    { ...WOODS, length: 110, turn: 15, rise: 2 },
    { ...WOODS, length: 130, turn: -25, rise: 3 },
    { ...WOODS, length: 70, turn: 55, rise: 3 },
    { ...WOODS, length: 60, turn: 25, rise: 4 },
    { ...WOODS, length: 110, turn: -20, rise: 2 },
    { ...WOODS, length: 50, turn: -55, rise: 3 },
    { ...WOODS, length: 130, turn: 10, rise: 1 },
    { ...HAIRPIN, gorge: 'right' },
    { ...HAIRPIN, gorge: 'left' },
    { length: 60, turn: -25, rise: 5, gorge: 'left', edge: 'barrier' }, // a short way along the gorge
    { ...WOODS, length: 80, turn: 60, rise: 3 },
    { ...WOODS, length: 90, turn: -20, rise: 2 },
    { ...WOODS, length: 130, turn: -30, rise: 1 },
    { ...HAIRPIN, gorge: 'left', turn: -86 },
    { ...HAIRPIN, gorge: 'right', turn: -86 },
    { ...WOODS, length: 120, turn: 30, rise: 3 },
    { ...WOODS, length: 90, turn: 45, rise: -2 },
    { ...WOODS, length: 110, turn: -40, rise: -3 },
    { length: 140, turn: 0, rise: -1, gorge: 'none', edge: 'open' }, // the rock closes in: towards the tunnel
  ],
};
