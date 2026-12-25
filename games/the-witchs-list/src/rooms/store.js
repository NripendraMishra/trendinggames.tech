// What stands in the store. What the fields mean stands in hall.js.
const SHELF = [0.07, 0.385, 0.655, 0.965, 1.275, 1.655]; // the heights of its boards
const WEST = { x: -1.58, z: 0.1 };
const SOUTH = { x: -0.88, z: 1.98 };

export const STORE = [
  { prop: 'store/larder', x: 0.8, z: -1.95, hides: 'inside' },
  { prop: 'store/shelf', ...WEST, turn: 90 },
  { prop: 'kitchen/tall_jar', x: WEST.x, y: SHELF[4], z: -0.32, size: 0.7 },
  { prop: 'kitchen/wide_jar', x: WEST.x, y: SHELF[4], z: -0.02, size: 0.8 },
  { prop: 'kitchen/handle_jar', x: WEST.x, y: SHELF[3], z: 0.48, turn: 40, size: 0.75 },
  { prop: 'kitchen/open_pot', x: WEST.x, y: SHELF[3], z: 0, size: 0.9 },
  { prop: 'kitchen/brass_pot', x: WEST.x, y: SHELF[2], z: 0.35, size: 0.9 },
  { prop: 'kitchen/bowl', x: WEST.x, y: SHELF[2], z: -0.25 },
  { prop: 'attic/jug', x: WEST.x, y: SHELF[4], z: 0.45, turn: 30, size: 1.3 },
  { prop: 'store/shelf', ...SOUTH, turn: 180 },
  { prop: 'kitchen/milk_can', x: -1.25, y: SHELF[3], z: SOUTH.z, size: 0.95 },
  { prop: 'kitchen/wide_jar', x: -0.85, y: SHELF[3], z: SOUTH.z, size: 0.85 },
  { prop: 'kitchen/tall_jar', x: -0.5, y: SHELF[4], z: SOUTH.z, size: 0.7 },
  { prop: 'kitchen/basket', x: -1.1, y: SHELF[2], z: SOUTH.z, turn: 10, size: 1.3 },
  { prop: 'kitchen/stew_pot', x: -0.55, y: SHELF[1], z: SOUTH.z, size: 0.75 },
  { prop: 'kitchen/barrel', x: 1.45, z: 1.86, size: 0.95 },
  { prop: 'store/sack', x: 0.52, z: 1.96, turn: 20 },
  { prop: 'store/sack', x: 0.3, z: 1.38, turn: 130, size: 0.9 },
  { prop: 'store/sack', x: -1.55, z: -0.95, turn: 250, size: 0.85 },
  { prop: 'attic/crate', x: 1.64, z: -0.47, turn: 90 },
  { prop: 'attic/lantern', x: 1.64, y: 0.35, z: -0.6, turn: 15, size: 0.8 },
  { prop: 'kitchen/bucket', x: 1.67, z: -1.2, turn: 25 },
  { prop: 'kitchen/pan', x: 1.88, y: 1.75, z: -0.55, turn: -90, size: 1.2 },
  { prop: 'store/cobweb', x: 1.88, y: 2.86, z: 2.28, turn: 180, size: 0.9 },
  { prop: 'store/cobweb', x: -1.88, y: 2.86, z: -2.28, size: 0.75 },
];
