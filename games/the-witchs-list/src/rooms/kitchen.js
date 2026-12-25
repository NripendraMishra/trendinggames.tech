// What stands in the kitchen. What the fields mean stands in hall.js.
const ON_HEARTH = 0.85;
const ON_TABLE = 0.815;
const ON_SHELF = 1.62;
const DRESSER = { middle: 1.5, upper: 1.795 };

export const KITCHEN = [
  { prop: 'kitchen/hearth', x: -2.82, z: -0.5, turn: 90 },
  { prop: 'kitchen/brass_pot', x: -2.79, y: ON_HEARTH, z: -0.08, size: 1.15 },
  { prop: 'kitchen/stew_pot', x: -2.79, y: ON_HEARTH, z: -0.91, size: 0.72 },
  { prop: 'kitchen/knife', x: -2.32, y: 1.54, z: -0.58, turn: 90 },
  { prop: 'kitchen/table', x: 0.55, z: 0.55, size: 0.85, hides: 'under', opens: 180 },
  { prop: 'kitchen/teapot', x: 0.2, y: ON_TABLE, z: 0.4, turn: 60, size: 1.3 },
  { prop: 'kitchen/cup', x: 0.1, y: ON_TABLE, z: 0.8, turn: 20, size: 1.2 },
  { prop: 'kitchen/bowl', x: 0.8, y: ON_TABLE, z: 0.35 },
  { prop: 'kitchen/board', x: 1.15, y: ON_TABLE, z: 0.65, turn: 14 },
  { prop: 'kitchen/onion', x: 1.25, y: ON_TABLE + 0.035, z: 0.65, turn: 70 },
  { prop: 'kitchen/stool', x: -0.2, z: 1.45, turn: 15, size: 0.9 },
  { prop: 'kitchen/dresser', x: 1.2, z: 3.13, turn: 180, size: 0.95 },
  { prop: 'kitchen/tall_jar', x: 1.35, y: DRESSER.upper, z: 3.3, turn: 180, size: 0.65 },
  { prop: 'kitchen/wide_jar', x: 1.43, y: DRESSER.middle, z: 3.3, turn: 180, size: 0.8 },
  { prop: 'kitchen/milk_can', x: 0.97, y: DRESSER.middle, z: 3.3, turn: 180, size: 0.85 },
  { prop: 'kitchen/barrel', x: 2.65, z: 2.9, size: 0.95 },
  { prop: 'kitchen/basket', x: 2.75, z: 2.0, turn: 70, size: 1.7 },
  { prop: 'kitchen/shelf', x: 3.19, y: ON_SHELF, z: 1.2, turn: -90 },
  { prop: 'kitchen/open_pot', x: 3.06, y: ON_SHELF, z: 0.95, turn: -80, size: 0.9 },
  { prop: 'kitchen/handle_jar', x: 3.06, y: ON_SHELF, z: 1.5, turn: -40, size: 0.85 },
  { prop: 'kitchen/tub', x: 0.0, z: -2.9, turn: 22, size: 1.3 },
  { prop: 'kitchen/bucket', x: 0.75, z: -3.1, turn: 25 },
  { prop: 'kitchen/broom', x: 3.1, z: -2.75, turn: -90 },
  { prop: 'kitchen/pan', x: 0, y: 1.75, z: -3.48, size: 1.25 },
];
