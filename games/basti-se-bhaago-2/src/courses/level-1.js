// Level 1, Ghat ki shuruaat: wide bends up the hillside, one hairpin, and Naina met for the first time.
// turn: degrees over the section, + = left. rise: %. gorge: the side it falls away on ('none' = rock on both sides).

import { WORDS } from '../words.js';

const { name, lines: said } = WORDS.levels[0];
const HAIRPIN = { length: 24, rise: 3.5, edge: 'parapet', turn: 86 }; // half of one: a 16 m radius

export const level1 = {
  name,
  tornAt: 153, // metres along: the barrier is torn there, right behind her
  night: 'black',
  naina: {
    speed: 8.8, // m/s: slower than anywhere later
    visits: [
      { kind: 'stand', at: 152, offset: 3.5, vanishes: true }, // she asks for a lift
      { kind: 'sideWindow', at: 240, vanishes: true }, // after a silence
      { kind: 'stand', at: 338, offset: 1.1 }, // the next bend, and there she is again, out on the road: the headlights hold her feet longest here
      { kind: 'fake', at: 600 },
      { kind: 'ahead', at: 712 }, // on the straight, well before the hairpin
      { kind: 'glass', at: 1035, gap: 24 }, // and from here to the end she is close
    ],
  },
  animals: [
    { kind: 'kakar', at: 92, side: -1, margin: 6 },
    { kind: 'dogs', at: 505, side: -1 },
    { kind: 'bats', at: 875 },
    { kind: 'kakar', at: 1160, side: 1, margin: 1.5 }, // this one must be braked for
  ],
  // recordings that lead up to what comes next: the scare itself cuts them off
  cues: [
    { at: 12, name: 'cry' }, // someone by the road ahead, nearer and nearer
    { at: 205, name: 'knock' }, // words at the window, then a hand on it
    { at: 405, name: 'giggle' }, // she is after the car now, and enjoys it
    { at: 528, name: 'false-alarm' }, // everything says now, and then only the lights flicker
    { at: 676, name: 'laugh-far' },
    { at: 752, name: 'whispers' },
    { at: 885, name: 'bell' }, // twelve seconds of it, and it breaks off
    { at: 1016, name: 'drawn-in' },
  ],
  // stretches on which all goes quiet: something is about to happen
  hushes: [{ from: 208, to: 240 }, { from: 598, to: 622 }, { from: 688, to: 712 }, { from: 1008, to: 1035 }],
  stare: { from: 313, to: 331 }, // the driver's eyes are drawn to her feet
  // what is heard and thought on the way, from one place to another. Never a warning: the scare comes first, the words after it
  lines: [
    { from: 12, to: 72, speaker: 'radio', text: said.roadClosed },
    { from: 76, to: 146, speaker: 'radio', text: said.herThings },
    { from: 186, to: 208, speaker: 'driver', text: said.whereDidSheGo },
    { from: 352, to: 378, speaker: 'driver', text: said.herFeet },
    { from: 384, to: 426, speaker: 'driver', text: said.sheIsComing },
  ],
  rocks: [ // fallen onto the road. size: its radius in metres
    { s: 452, offset: -3.3, size: 0.45 },
    { s: 655, offset: 2.1, size: 0.6 },
    { s: 1010, offset: -3.2, size: 0.5 },
  ],
  keepsake: { kind: 'payal', s: 470, offset: 2.9, says: { speaker: 'naina', text: said.payal } }, // at the open edge, where the bend begins
  milestones: [{ s: 40, number: 44 }, { s: 1040, number: 43 }],
  sights: [0, 110, 300, 440, 560, 800, 960, 1080], // where the J key jumps to
  sections: [
    { length: 130, turn: 0, rise: 4, gorge: 'right', edge: 'parapet' },
    { length: 60, turn: 55, rise: 4.5, gorge: 'right', edge: 'barrier' },
    { length: 80, turn: 0, rise: 5, gorge: 'right', edge: 'parapet' },
    { length: 100, turn: -80, rise: 4, gorge: 'right', edge: 'barrier' }, // round a ravine: she stands half way
    { length: 110, turn: 20, rise: 6, gorge: 'right', edge: 'open' },
    { length: 90, turn: 75, rise: 5, gorge: 'right', edge: 'parapet' },
    { length: 60, turn: -15, rise: 6, gorge: 'right', edge: 'parapet' },
    { length: 80, turn: -45, rise: 5, gorge: 'right', edge: 'barrier' },
    { length: 90, turn: 0, rise: 6, gorge: 'right', edge: 'open' },
    { ...HAIRPIN, gorge: 'right' },
    { ...HAIRPIN, gorge: 'left' },
    { length: 90, turn: -30, rise: 6, gorge: 'left', edge: 'barrier' },
    { length: 80, turn: 40, rise: 5, gorge: 'left', edge: 'parapet' },
    { length: 100, turn: -50, rise: 5, gorge: 'left', edge: 'open' },
    { length: 80, turn: 25, rise: 2, gorge: 'left', edge: 'parapet' },
    { length: 130, turn: 0, rise: 0, gorge: 'none', edge: 'open' }, // between the rocks, and out of her reach
  ],
};
