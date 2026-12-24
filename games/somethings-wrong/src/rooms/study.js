// Night 4: the study. What the fields mean stands in index.js.
const ON_DESK = 0.785;
const ON_CHESS_TABLE = 0.75;
const ON_CHESS_BOARD = 0.774;
const ON_CONSOLE = 0.66;
const ON_TELEPHONE = 0.105;
const BOOKCASE = { x: -2.1, z: -2.42 };
const DESK = { x: -0.12, z: -0.95 };
const TELEPHONE = { x: -0.66, z: -0.95, turn: 12, size: 1.25 };
const PHOTO = { x: 1.32, y: 2.08, z: -2.59 };

const THINGS = [
  { prop: 'bookcase', ...BOOKCASE },
  { prop: 'face_between_books', ...BOOKCASE, isGone: true },
  { prop: 'ship', x: -2.1, y: 2.35, z: -2.4, turn: 8, size: 0.032 },
  { prop: 'side_bookcase', x: -2.82, z: -1.12, turn: 90 },
  { prop: 'desk', ...DESK },
  { prop: 'drawer', ...DESK },
  { prop: 'desk_chair', x: -0.12, z: -1.72, size: 1.08 },
  { prop: 'telephone', ...TELEPHONE, y: ON_DESK },
  { prop: 'receiver', ...TELEPHONE, y: ON_DESK + ON_TELEPHONE * TELEPHONE.size },
  { prop: 'candlestick', x: -0.3, y: ON_DESK, z: -1.08, size: 1.3 },
  { prop: 'notebook', x: -0.02, y: ON_DESK, z: -0.83, turn: -6, size: 1.1 },
  { prop: 'microscope', x: 0.42, y: ON_DESK, z: -1.02, turn: 28 },
  { prop: 'family_photo', ...PHOTO },
  { prop: 'family_photo_with_her', ...PHOTO, isGone: true },
  { prop: 'statue', x: 1.25, z: -1.95, turn: -8, size: 0.7 },
  { prop: 'console', x: 2.8, z: -0.75, turn: -90 },
  { prop: 'lion', x: 2.8, y: ON_CONSOLE, z: -0.4, turn: -62, size: 1.1 },
  { prop: 'books', x: 2.82, y: ON_CONSOLE, z: -1.05, turn: -90 },
  { prop: 'shield', x: 2.99, y: 2.1, z: -0.5, turn: -90, size: 0.8 },
  { prop: 'sword', x: 2.99, y: 2.05, z: -1.15, turn: -90, size: 0.95 },
  { prop: 'globe', x: 2.0, z: 0.45, turn: 30 },
  { prop: 'chess_table', x: -1.2, z: 0.75 },
  { prop: 'chess_board', x: -1.2, y: ON_CHESS_TABLE, z: 0.75, size: 1.2 },
  { prop: 'black_pieces', x: -1.2, y: ON_CHESS_BOARD, z: 0.96, size: 1.2 },
  { prop: 'white_pieces', x: -1.2, y: ON_CHESS_BOARD, z: 0.54, size: 1.2 },
  { prop: 'armchair', x: -2.12, z: 0.45, turn: 72 },
  { prop: 'stool', x: -0.45, z: 1.0, turn: 20, size: 0.85 },
];

const CHANGES = [
  { id: 'door', level: 1, noise: 'door', things: ['door'], open: 62 },
  { id: 'statue', level: 1, noise: 'drag-stone', things: ['statue'], to: { x: 1.1, z: 0.1, turn: -16 } },
  { id: 'globe', level: 1, noise: 'spinning-wheel', things: ['globe'], to: { size: 1.55 } },
  { id: 'chess_chair', level: 1, noise: 'drag-wood', things: ['armchair'], to: { isGone: true } },
  { id: 'face_between_books', level: 2, noise: 'books', things: ['face_between_books'], to: { isGone: false } },
  { id: 'receiver', level: 2, noise: 'receiver', things: ['receiver'], to: { x: -0.42, y: ON_DESK, z: -0.68, turn: 68 } },
  { id: 'white_pieces', level: 2, noise: 'chess', things: ['white_pieces'], to: { isGone: true } },
  { id: 'sword', level: 2, noise: 'blade', things: ['sword'], to: { isGone: true } },
  { id: 'family_photo', level: 3, noise: 'frame', things: ['family_photo_with_her'], to: { isGone: false } },
  { id: 'ship', level: 3, noise: 'timber', things: ['ship'], to: { isMirrored: true } },
  { id: 'candle_and_microscope', level: 3, noise: 'metal', things: ['candlestick', 'microscope'], swap: true },
  { id: 'drawer', level: 3, noise: 'drawer', things: ['drawer'], to: { z: DESK.z + 0.24 } },
];

export const STUDY = {
  id: 'study',
  air: 'old-house',
  things: THINGS,
  changes: CHANGES,
  leaves: { door: -1 },
  moonFrom: [-0.5, 5.6, -7.6],
  herPlaces: [
    { x: -0.04, y: 0.18, z: -3.02 },
    { x: 2.41, z: -2.72, turn: -24 },
    { x: 0.02, z: 2.35 },
  ],
};
