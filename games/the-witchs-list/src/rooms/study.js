// What stands in the study. What the fields mean stands in hall.js.
const CASE = 2.12; // x of the bookcases
const DESK = { x: 0.35, z: -1.15 };
const ON_DESK = 0.785;
const TELEPHONE = { x: DESK.x - 0.58, z: DESK.z, turn: 12, size: 1.25 };
const CHESS = { x: -1.05, z: 1.45 };

export const STUDY = [
  { prop: 'study/desk', ...DESK, hides: 'under', opens: 180 },
  { prop: 'study/drawer', ...DESK, case: 'drawer', moves: { z: 0.27 } },
  { prop: 'chain/key', x: DESK.x - 0.6, y: 0.602, z: DESK.z + 0.27, turn: 35, find: 'attic-key', within: 'drawer' },
  { prop: 'study/desk_chair', x: 1.4, z: -2.3, turn: -35, size: 1.05 },
  { prop: 'study/telephone', ...TELEPHONE, y: ON_DESK },
  { prop: 'study/receiver', ...TELEPHONE, y: ON_DESK + 0.105 * TELEPHONE.size },
  { prop: 'dining/candlestick', x: DESK.x - 0.22, y: ON_DESK, z: DESK.z - 0.15, size: 1.3 },
  { prop: 'study/notebook', x: DESK.x + 0.1, y: ON_DESK, z: DESK.z + 0.1, turn: -6, size: 1.1 },
  { prop: 'study/microscope', x: DESK.x + 0.58, y: ON_DESK, z: DESK.z, turn: 28 },
  { prop: 'study/bookcase', x: CASE, z: -1.6, turn: -90 },
  { prop: 'study/side_bookcase', x: CASE, z: 0.02, turn: -90 },
  { prop: 'study/ship', x: CASE, y: 2.35, z: -1.6, turn: 90, size: 0.032 },
  { prop: 'study/lion', x: CASE, y: 2.35, z: 0.05, turn: -70 },
  { prop: 'study/globe', x: 1.93, z: 1.25, turn: 30 },
  { prop: 'study/statue', x: -1.82, z: -2.31, turn: 20, size: 0.5 },
  { prop: 'study/chess_table', ...CHESS },
  { prop: 'study/chess_board', ...CHESS, y: 0.75, size: 1.2 },
  { prop: 'study/black_pieces', x: CHESS.x, y: 0.774, z: CHESS.z + 0.21, size: 1.2 },
  { prop: 'study/white_pieces', x: CHESS.x, y: 0.774, z: CHESS.z - 0.21, size: 1.2 },
  { prop: 'study/armchair', x: -1.72, z: 2.15, turn: 130 },
  { prop: 'study/shield', x: -2.28, y: 2.0, z: 1.55, turn: 90, size: 0.8 },
  { prop: 'study/sword', x: -2.28, y: 2.0, z: 0.75, turn: 90, size: 0.95 },
  { prop: 'sitting-room/painting_wide', x: -0.5, y: 2.0, z: 2.78, turn: 180, size: 1.5 },
];
