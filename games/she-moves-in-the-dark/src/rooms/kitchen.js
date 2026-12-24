// Night 3: the kitchen. What the fields mean stands in index.js.
const ON_TABLE = 0.77;
const ON_BOARD = 0.8;
const ON_HEARTH = 0.85;
const ON_SHELF = 1.62;
const ON_DRESSER = { counter: 1.11, middle: 1.5, upper: 1.795, top: 2.44 };
const HEARTH = { x: -2.03, z: -2.23 };
const TUB = { x: -1.3, z: 0.7, turn: 22, size: 1.3 };

const THINGS = [
  { prop: 'hearth', ...HEARTH },
  { prop: 'fire', ...HEARTH, isGone: true },
  { prop: 'brass_pot', x: -2.45, y: ON_HEARTH, z: -2.2, size: 1.15 },
  { prop: 'stew_pot', x: -1.62, y: ON_HEARTH, z: -2.2, size: 0.72 },
  { prop: 'knife', x: -1.95, y: 1.54, z: -1.73 },
  { prop: 'shelf', x: -2.99, y: ON_SHELF, z: -0.55, turn: 90 },
  { prop: 'open_pot', x: -2.86, y: ON_SHELF, z: -0.8, turn: 80, size: 0.9 },
  { prop: 'handle_jar', x: -2.86, y: ON_SHELF, z: -0.25, turn: 40, size: 0.85 },
  { prop: 'barrel', x: -2.5, z: -0.75, size: 0.95 },
  { prop: 'basket', x: -2.35, z: 0.2, turn: 20, size: 1.7 },
  { prop: 'bucket', x: -1.0, z: -2.1, turn: 25 },
  { prop: 'tub', ...TUB },
  { prop: 'someone_in_the_tub', ...TUB, isGone: true },
  { prop: 'pan', x: 0.5, y: 1.72, z: -2.59, size: 1.25 },
  { prop: 'dresser', x: 2.47, z: -2.25, size: 0.95 },
  { prop: 'tall_jar', x: 2.32, y: ON_DRESSER.upper, z: -2.42, size: 0.65 },
  { prop: 'wide_jar', x: 2.24, y: ON_DRESSER.middle, z: -2.42, size: 0.8 },
  { prop: 'milk_can', x: 2.7, y: ON_DRESSER.middle, z: -2.42, size: 0.85 },
  { prop: 'diya_lantern', x: 1.95, y: 2.27, z: -0.6, size: 2 },
  { prop: 'broom', x: 2.92, z: -0.95, turn: -90 },
  { prop: 'table', x: 1.5, z: 0.05, size: 0.8 },
  { prop: 'stool', x: 0.1, z: 0.65, turn: 15, size: 0.9 },
  { prop: 'teapot', x: 1.3, y: ON_TABLE, z: -0.12, turn: 60, size: 1.3 },
  { prop: 'cup', x: 1.22, y: ON_TABLE, z: 0.26, turn: 20, size: 1.2 },
  { prop: 'second_cup', x: 1.62, y: ON_TABLE, z: 0.27, turn: -40, size: 1.2, isGone: true },
  { prop: 'bowl', x: 1.8, y: ON_TABLE, z: -0.18 },
  { prop: 'apple', x: 1.98, y: ON_TABLE, z: -0.2, turn: 40 },
  { prop: 'board', x: 2.12, y: ON_TABLE, z: 0.12, turn: 14 },
  { prop: 'pomegranate', x: 1.86, y: ON_TABLE, z: 0.02 },
  { prop: 'onion', x: 2.24, y: ON_BOARD, z: 0.12, turn: 70 },
];

const CHANGES = [
  { id: 'door', level: 1, noise: 'door', things: ['door'], open: 62 },
  { id: 'fire', level: 1, noise: 'fire', things: ['fire'], to: { isGone: false } },
  { id: 'stool', level: 1, noise: 'drag-wood', things: ['stool'], to: { x: 0.85, y: ON_TABLE, z: 0.05 } },
  { id: 'barrel', level: 1, noise: 'drag-wood', things: ['barrel'], to: { x: -0.45, z: -0.45 } },
  { id: 'someone_in_the_tub', level: 2, noise: 'water', things: ['someone_in_the_tub'], to: { isGone: false } },
  { id: 'knife', level: 2, noise: 'blade', things: ['knife'], to: { x: 2.03, y: 0.785, z: 0.12 } },
  { id: 'brass_pot', level: 2, noise: 'metal', things: ['brass_pot'], to: { size: 2 } },
  { id: 'diya_lantern', level: 2, noise: 'metal', things: ['diya_lantern'], to: { isGone: true } },
  { id: 'broom', level: 3, noise: 'sticks', things: ['broom'], to: { isUpsideDown: true, y: 1.45 } },
  { id: 'teapot_and_bowl', level: 3, noise: 'china', things: ['teapot', 'bowl'], swap: true },
  { id: 'second_cup', level: 3, noise: 'china', things: ['second_cup'], to: { isGone: false } },
  { id: 'pan', level: 3, noise: 'metal', things: ['pan'], to: { isGone: true } },
];

export const KITCHEN = {
  id: 'kitchen',
  air: 'drip',
  things: THINGS,
  changes: CHANGES,
  leaves: { door: -1 },
  moonFrom: [3.3, 5.6, -7.6],
  herPlaces: [
    { x: 1.26, y: 0.1, z: -3.02, turn: -14 },
    { x: -0.32, z: -2.72, turn: 4 },
    { x: 0.02, z: 2.35 },
  ],
};
