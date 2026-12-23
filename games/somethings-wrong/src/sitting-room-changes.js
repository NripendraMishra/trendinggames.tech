// What can change in the sitting room while it is dark. things: what a click must hit; no thing is in two changes, so they
// never get into each other's way during a night. level: 1 plain to see, 3 easy to miss. to: only what is different.
export const SITTING_ROOM_CHANGES = [
  { id: 'door', level: 1, things: ['door'], open: 62 }, // degrees
  { id: 'armchair', level: 1, things: ['armchair'], to: { x: -1.1, z: 0.95, turn: 150 } },
  { id: 'rocking_chair', level: 1, things: ['rocking_chair'], to: { turn: 205 } },
  { id: 'mirror', level: 1, things: ['mirror'], to: { isUpsideDown: true } },
  { id: 'grandfather_clock', level: 2, things: ['grandfather_clock'], to: { size: 0.72 } },
  { id: 'vase_and_clock', level: 2, things: ['vase', 'mantel_clock'], swap: true },
  { id: 'horse', level: 2, things: ['horse'], to: { size: 3.1 } },
  { id: 'books', level: 2, things: ['books'], gone: true },
  { id: 'bust', level: 3, things: ['bust'], to: { turn: 166 } },
  { id: 'painting_wide', level: 3, things: ['painting_wide'], to: { isUpsideDown: true } },
  { id: 'painting_tall', level: 3, things: ['painting_tall'], gone: true },
  { id: 'oval_photo', level: 3, things: ['oval_photo'], to: { y: 1.95 } },
];
