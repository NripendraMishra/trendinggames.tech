// What stands in the library. What the fields mean stands in hall.js.
const CASE = 1.18; // the size of a bookcase
const ON_CASE = 2.35 * CASE;
const ON_TABLE = 0.802;
const NORTH = -3.235;
const MIDDLE = { x: 0.35, z: -1.0 }; // two bookcases back to back: one can run round them, and not see over them

export const LIBRARY = [
  { prop: 'study/side_bookcase', x: -1.85, z: NORTH, size: CASE },
  { prop: 'study/bookcase', x: 0, z: NORTH, size: CASE },
  { prop: 'study/side_bookcase', x: 1.85, z: NORTH, size: CASE },
  { prop: 'study/bookcase', x: 2.585, z: -2.02, turn: -90, size: CASE },
  { prop: 'study/side_bookcase', x: 2.585, z: -0.17, turn: -90, size: CASE },
  { prop: 'study/bookcase', x: MIDDLE.x, z: MIDDLE.z + 0.205, size: CASE },
  { prop: 'study/side_bookcase', x: MIDDLE.x, z: MIDDLE.z - 0.205, turn: 180, size: CASE },
  { prop: 'study/lion', x: 0.9, y: ON_CASE, z: MIDDLE.z + 0.1, turn: -15 },
  { prop: 'store/reading_table', x: 0.35, z: 1.25, hides: 'under' },
  { prop: 'sitting-room/oil_lamp', x: 0.95, y: ON_TABLE, z: 1.05, size: 0.8 },
  { prop: 'sitting-room/books', x: -0.25, y: ON_TABLE, z: 1.07, turn: 8, size: 0.9 },
  { prop: 'study/notebook', x: 0.35, y: ON_TABLE, z: 1.45, turn: 174, size: 1.1 },
  { prop: 'dining/candlestick', x: 0.62, y: ON_TABLE, z: 0.95, size: 1.4 },
  { prop: 'store/ladder', x: -2.4, z: -0.55, turn: 90 },
  { prop: 'study/globe', x: -2.4, z: 0.42, turn: 30 },
  { prop: 'study/armchair', x: -2.3, z: 1.45, turn: 82 },
  { prop: 'study/statue', x: 2.15, z: 2.8, turn: -40, size: 0.6 },
  { prop: 'sitting-room/oval_photo', x: -2.77, y: 2.0, z: 0.42, turn: 90, size: 1.2 },
  { prop: 'sitting-room/painting_tall', x: -1.55, y: 2.05, z: 3.42, turn: 180, size: 1.1 },
  { prop: 'store/cobweb', x: -2.7, y: 3.35, z: -3.35, size: 1.1 },
];
