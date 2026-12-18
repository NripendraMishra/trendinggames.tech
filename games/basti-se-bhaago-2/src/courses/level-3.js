// Level 3, Purani surang: an old railwayman's tunnel through the mountain, shut for years. Stuttering bulbs, her face on
// the walls, a car that never came out. In here she is not only behind the car: she is in it.

import { WORDS } from '../words.js';

const { name, lines: said } = WORDS.levels[2];
const TUNNEL = { gorge: 'none', edge: 'open', tunnel: true };
const OPEN = { gorge: 'none', edge: 'open' }; // rock on both sides

export const level3 = {
  name,
  night: 'black',
  haze: 0.016,
  naina: {
    speed: 9.6, // m/s
    visits: [
      { kind: 'stand', at: 206, offset: 2.7, vanishes: true }, // beside the tunnel's mouth, as if she were showing the way in
      { kind: 'seatScream', at: 244, waits: 8.3, vanishes: true }, // after the gust and the swarm, when it has gone quiet
      { kind: 'backSeat', at: 498, vanishes: true }, // the driver has just read "Peeche dekho" on the wall
      { kind: 'ahead', at: 672 }, // all the bulbs have died, one after the other
      { kind: 'stand', at: 832, offset: 1.2 }, // under the last bulb, before the roof has come down
      { kind: 'fake', at: 998 },
      { kind: 'sideWindow', at: 1168 }, // past the old car, when that seems to be over and she has said her words about the ticket
      { kind: 'backSeat', at: 1240 },
      { kind: 'stand', at: 1378, offset: -1.6 }, // in the car's own lane
      { kind: 'sideSeat', at: 1538 }, // out of the tunnel, and not alone
      { kind: 'glass', at: 1680, gap: 30 },
    ],
  },
  animals: [
    { kind: 'kakar', at: 92, side: -1, margin: 4 },
    { kind: 'swarm', at: 244, waits: 4.9 }, // as the posters come off the windscreen
    { kind: 'dogs', at: 928, side: -1 }, // where the roof has come down
    { kind: 'bats', at: 1465 }, // out of the tunnel with the car
  ],
  gusts: [{ at: 244 }], // nobody stops to read a poster: the wind brings them to the driver. Nothing stands on the road here
  blackouts: [{ at: 630, to: 800 }],
  wrecks: [{ s: 1090, offset: -2.35, wakesAt: 1074 }],
  // recordings that lead up to what comes next: the scare itself cuts them off
  cues: [
    { at: 60, name: 'cry' }, // out of the tunnel
    { at: 460, name: 'whispers' },
    { at: 720, name: 'giggle' },
    { at: 760, name: 'bell' },
    { at: 972, name: 'false-alarm' },
    { at: 1026, name: 'knock' }, // from inside the old car
    { at: 1190, name: 'whispers' },
    { at: 1300, name: 'cry' },
    { at: 1450, name: 'laugh-far' },
    { at: 1600, name: 'drawn-in' },
  ],
  // stretches on which all goes quiet: something is about to happen
  hushes: [{ from: 478, to: 498 }, { from: 646, to: 672 }, { from: 1050, to: 1074 }],
  lines: [
    { from: 10, to: 64, speaker: 'radio', text: said.tunnelShut },
    { from: 108, to: 150, speaker: 'driver', text: said.someoneCries },
    { from: 266, to: 306, speaker: 'driver', text: said.thatGirl },
    { from: 578, to: 616, speaker: 'driver', text: said.whoWasInTheMirror },
    { from: 720, to: 760, speaker: 'driver', text: said.lampsOut },
    { from: 1018, to: 1048, speaker: 'driver', text: said.oldCar },
    { from: 1310, to: 1350, speaker: 'nainaOnRadio', text: said.mySeat },
    { from: 1490, to: 1526, speaker: 'driver', text: said.outside },
  ],
  // LAPATA: NAINA. face: 0, alive, to 3. One every few metres on each of the sides
  posters: [
    { from: 222, to: 250, every: 9, sides: [-1, 1], face: 0 },
    { from: 385, to: 425, every: 12, sides: [-1, 1], face: 0 },
    { from: 438, to: 460, every: 7, sides: [-1, 1], face: 1 },
    { from: 472, to: 494, every: 5, sides: [-1, 1], face: 3 },
    { from: 580, to: 622, every: 14, sides: [1], face: 1 },
    { from: 720, to: 810, every: 18, sides: [-1, 1], face: 2 },
    { from: 980, to: 1040, every: 15, sides: [-1, 1], face: 2 },
    { from: 1180, to: 1238, every: 3.2, sides: [-1, 1], face: 3 }, // papered with her
    { from: 1400, to: 1490, every: 16, sides: [-1, 1], face: 3 },
  ],
  fallenTrees: [{ s: 880, side: -1, to: -0.6 }], // came down with the roof. side: where the root is. to: the offset the tip reaches
  rocks: [ // fallen onto the road. size: its radius in metres
    { s: 902, offset: -3.4, size: 0.6 },
    { s: 1290, offset: 2.7, size: 0.45 },
  ],
  keepsake: { kind: 'ticket', s: 1106, offset: -2.8, says: { speaker: 'naina', text: said.ticket } }, // close behind the old car
  milestones: [{ s: 40, number: 39 }, { s: 1640, number: 38 }],
  sights: [0, 130, 225, 420, 460, 620, 800, 860, 960, 1050, 1170, 1340, 1490, 1610], // where the J key jumps to
  sections: [
    { length: 70, turn: 0, rise: 4, gorge: 'right', edge: 'parapet' },
    { length: 70, turn: 50, rise: 3, gorge: 'right', edge: 'barrier' },
    { ...OPEN, length: 70, turn: 0, rise: 1 },
    { ...TUNNEL, length: 290, turn: 0, rise: 2 }, // long and straight: for a while the driver sees nothing of it
    { ...TUNNEL, length: 110, turn: -65, rise: 2 },
    { ...TUNNEL, length: 120, turn: 0, rise: 1 },
    { ...TUNNEL, length: 120, turn: 50, rise: 1 },
    { ...OPEN, length: 90, turn: 0, rise: 0 }, // the roof has come down
    { ...TUNNEL, length: 100, turn: 35, rise: -1 },
    { ...TUNNEL, length: 130, turn: 0, rise: -2 },
    { ...TUNNEL, length: 100, turn: -60, rise: -1 },
    { ...TUNNEL, length: 130, turn: 0, rise: 1 },
    { ...TUNNEL, length: 110, turn: 40, rise: 1 },
    { ...OPEN, length: 80, turn: 0, rise: -2 },
    { length: 60, turn: -60, rise: -3, gorge: 'left', edge: 'barrier' },
    { length: 170, turn: 15, rise: -3, gorge: 'left', edge: 'parapet' },
    { ...OPEN, length: 90, turn: 0, rise: -1 },
  ],
};
