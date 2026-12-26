// What stands in the sitting room. What the fields mean stands in hall.js.
const ON_CONSOLE = 0.949;
const ON_COFFEE_TABLE = 0.474;
const ON_CABINET = 2.007;
const CLOCK = { x: -2.55, z: -3.16 };

export const SITTING_ROOM = [
  { prop: 'chain/clock', ...CLOCK, ticks: 'tall-clock' },
  { prop: 'chain/clock_door', x: CLOCK.x + 0.178, z: CLOCK.z + 0.112, case: 'clock', moves: { turn: 115 } },
  { prop: 'chain/key', x: CLOCK.x - 0.085, y: 1.166, z: CLOCK.z - 0.03, turn: -90, tip: -90, find: 'library-key', within: 'clock' },
  { prop: 'sitting-room/console', x: -0.75, z: -3.08 },
  { prop: 'sitting-room/mirror', x: -0.75, y: 1.98, z: -3.38, size: 1.75 },
  { prop: 'sitting-room/mantel_clock', x: -0.75, y: ON_CONSOLE, z: -3.08, size: 1.25 },
  { prop: 'sitting-room/vase', x: -1.3, y: ON_CONSOLE, z: -3.08 },
  { prop: 'sitting-room/bust', x: -0.2, y: ON_CONSOLE, z: -3.08, turn: -14 },
  { prop: 'sitting-room/cabinet', x: 2.8, z: -2.3, turn: -90, size: 0.85, hides: 'inside' },
  { prop: 'sitting-room/horse', x: 2.8, y: ON_CABINET, z: -2.05, turn: -60, size: 2 },
  { prop: 'sitting-room/bull', x: 2.8, y: ON_CABINET, z: -2.65, turn: -60 },
  { prop: 'sitting-room/coffee_table', x: 0.15, z: -0.1, size: 0.85 },
  { prop: 'sitting-room/candelabra', x: 0.2, y: ON_COFFEE_TABLE, z: -0.25, turn: 20, size: 0.8 },
  { prop: 'sitting-room/books', x: 0.1, y: ON_COFFEE_TABLE, z: 0.15, turn: 186, size: 0.9 },
  { prop: 'sitting-room/sofa', x: 0.15, z: 1.3, turn: 180, size: 1.18 },
  { prop: 'sitting-room/armchair', x: -1.6, z: -0.55, turn: 78 },
  { prop: 'sitting-room/rocking_chair', x: 1.7, z: 0.5, turn: -62 },
  { prop: 'sitting-room/tall_table', x: 2.95, z: 3.0 },
  { prop: 'sitting-room/oil_lamp', x: 2.95, y: 0.761, z: 3.0 },
  { prop: 'sitting-room/painting_wide', x: 3.27, y: 1.95, z: 1.75, turn: -90, size: 1.6 },
  { prop: 'sitting-room/painting_tall', x: 0, y: 2.05, z: 3.37, turn: 180, size: 1 },
  { prop: 'sitting-room/oval_photo', x: -3.27, y: 1.95, z: -1.4, turn: 90, size: 1.2 },
];
