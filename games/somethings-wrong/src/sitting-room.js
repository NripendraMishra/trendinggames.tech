// Where everything stands in the sitting room. x: to the right, z: towards the player (the back wall is at -2.6, the side
// walls at -3 and 3), y: height, all in metres. turn: degrees, 0 looks at the player, 90 to the right.
// Each line is a thing of its own, so that it can be moved, turned or swapped while the power is off.
const ON_CONSOLE = 0.95;
const ON_COFFEE_TABLE = 0.47;
const ON_CABINET = 2.0;

export const SITTING_ROOM = [
  { prop: 'tall_table', x: -2.3, z: -0.05 },
  { prop: 'oil_lamp', x: -2.3, y: 0.76, z: -0.05 },
  { prop: 'console', x: 0.4, z: -2.2 },
  { prop: 'mirror', x: 0.4, y: 1.98, z: -2.59, size: 1.75 },
  { prop: 'mantel_clock', x: 0.4, y: ON_CONSOLE, z: -2.2, size: 1.25 },
  { prop: 'vase', x: -0.15, y: ON_CONSOLE, z: -2.2 },
  { prop: 'bust', x: 0.95, y: ON_CONSOLE, z: -2.2, turn: -14 },
  { prop: 'grandfather_clock', x: 2.68, z: -1.75, turn: -62 },
  { prop: 'cabinet', x: -2.55, z: -0.95, turn: 90, size: 0.85 },
  { prop: 'horse', x: -2.5, y: ON_CABINET, z: -0.75, turn: 60, size: 2 },
  { prop: 'rocking_chair', x: -1.3, z: -1.35, turn: 28 },
  { prop: 'coffee_table', x: 0.1, z: -0.15, size: 0.85 },
  { prop: 'candelabra', x: -0.3, y: ON_COFFEE_TABLE, z: -0.3, turn: 20, size: 0.8 },
  { prop: 'books', x: 0.22, y: ON_COFFEE_TABLE, z: -0.32, turn: 6, size: 0.9 },
  { prop: 'photo', x: 0.36, y: ON_COFFEE_TABLE, z: 0.1, turn: -106 },
  { prop: 'armchair', x: -1.85, z: 0.75, turn: 118 },
  { prop: 'sofa', x: 2.4, z: 0.1, turn: -90, size: 1.18 },
  { prop: 'painting_wide', x: 2.99, y: 2.05, z: -0.85, turn: -90, size: 1.6 },
  { prop: 'painting_tall', x: -2.71, y: 2.84, z: -2.59, size: 0.72 },
  { prop: 'oval_photo', x: 1.23, y: 2.62, z: -2.59, size: 0.9 },
  { prop: 'bull', x: -2.5, y: ON_CABINET, z: -1.25, turn: 60 },
];
