// Night 5: the attic, where the old mistress's own things are. What the fields mean stands in index.js.
const ON_CRATE = 0.31;
const ON_LONG_CRATE = 0.45;
const ON_BED = 0.5;
const CHAIR = { x: 2.05, z: 0.1, turn: -30, size: 0.92 };
const TRUNK = { x: -1.26, z: 0.35, turn: 12 };
const MIRROR = { x: -1.72, z: -2.25, turn: 14 };

const THINGS = [
  { prop: 'bed', x: -2.42, z: -1.35 },
  { prop: 'doll', x: -2.3, y: ON_BED, z: -0.85, turn: 35 },
  { prop: 'standing_mirror', ...MIRROR },
  { prop: 'old_mirror_with_her', ...MIRROR, isGone: true },
  { prop: 'birdcage', x: 1.5, y: 2.34, z: -1.55 },
  { prop: 'long_crate', x: -2.35, z: 0.25, turn: 8 },
  { prop: 'gramophone', x: -2.35, y: ON_LONG_CRATE, z: 0.3, turn: 62 },
  { prop: 'trunk', ...TRUNK },
  { prop: 'hands_from_the_trunk', ...TRUNK, isGone: true },
  { prop: 'wheelchair', x: -0.6, z: -1.75, turn: 12 },
  { prop: 'crutches', x: 0.36, z: -2.44 },
  { prop: 'rat', x: 0.95, z: -0.85, turn: 60, size: 2.3, isGone: true },
  { prop: 'spinning_wheel', x: 1.95, z: -1.95, turn: 70 },
  { prop: 'crate', x: 0.36, z: -2.02, turn: -3, size: 0.92 },
  { prop: 'lantern', x: 0.2, y: ON_CRATE, z: -2.0, turn: 20 },
  { prop: 'jug', x: 0.58, y: ON_CRATE, z: -2.0, turn: 30, size: 1.6 },
  { prop: 'suitcase', x: -2.52, y: ON_BED, z: -1.75, turn: 24, size: 0.85 },
  { prop: 'covered_chair', ...CHAIR },
  { prop: 'covered_someone', ...CHAIR, isGone: true },
];

const CHANGES = [
  { id: 'door', level: 1, noise: 'door', things: ['door'], open: 62 },
  { id: 'wheelchair', level: 1, noise: 'wheelchair', things: ['wheelchair'], to: { x: -0.3, z: 0.25, turn: 4 } },
  { id: 'doll', level: 1, noise: 'doll', things: ['doll'], to: { x: 1.0, y: 0, z: 0.3, turn: -14 } },
  { id: 'spinning_wheel', level: 1, noise: 'spinning-wheel', things: ['spinning_wheel'], to: { isGone: true } },
  { id: 'covered_someone', level: 2, noise: 'cloth', things: ['covered_chair', 'covered_someone'], swap: true },
  { id: 'hands_from_the_trunk', level: 2, noise: 'trunk', things: ['hands_from_the_trunk'], to: { isGone: false } },
  { id: 'birdcage', level: 2, noise: 'cage', things: ['birdcage'], to: { size: 1.6 } },
  { id: 'gramophone', level: 2, noise: 'gramophone', things: ['gramophone'], to: { isMirrored: true } },
  { id: 'old_mirror', level: 3, noise: 'frame', things: ['old_mirror_with_her'], to: { isGone: false } },
  { id: 'rat', level: 3, noise: 'rat', things: ['rat'], to: { isGone: false } },
  { id: 'crutches', level: 3, noise: 'sticks', things: ['crutches'], to: { isGone: true } },
  { id: 'lantern_and_jug', level: 3, noise: 'metal', things: ['lantern', 'jug'], swap: true },
];

export const ATTIC = {
  id: 'attic',
  air: 'attic-wind',
  things: THINGS,
  changes: CHANGES,
  leaves: { door: -1 },
  moonFrom: [-1.85, 5.6, -7.6],
  herPlaces: [
    { x: -0.47, y: -0.08, z: -3.02 },
    { x: 1.16, z: -2.72, turn: -12 },
    { x: 0.02, z: 2.35 },
  ],
};
