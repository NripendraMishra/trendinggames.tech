// Night 2: the bedroom. What the fields mean stands in index.js.
const ON_COMMODE = 1.21;
const ON_NIGHTSTAND = 0.7;
const ON_WARDROBE = 2.21;
const MATTRESS = 0.45;

const THINGS = [
  { prop: 'wardrobe', x: -2.68, z: -0.55, turn: 90 },
  { prop: 'suitcases', x: -2.68, y: ON_WARDROBE, z: -0.55, turn: 90, size: 0.72 },
  { prop: 'commode', x: -0.72, z: -2.27 },
  { prop: 'mirror', x: -0.72, y: 2.12, z: -2.59, size: 1.45 },
  { prop: 'jug', x: -1.13, y: ON_COMMODE, z: -2.25 },
  { prop: 'elephant', x: -0.86, y: ON_COMMODE, z: -2.12, turn: 30, size: 1.7 },
  { prop: 'photo', x: -0.56, y: ON_COMMODE, z: -2.2, turn: -90 },
  { prop: 'brass_jug', x: -0.26, y: ON_COMMODE, z: -2.25, size: 0.8 },
  { prop: 'bed', x: 1.95, z: -0.95, turn: -90 },
  { prop: 'someone', x: 1.9, y: MATTRESS, z: -0.95, isGone: true },
  { prop: 'nightstand', x: 2.6, z: -2.2 },
  { prop: 'alarm_clock', x: 2.45, y: ON_NIGHTSTAND, z: -2.1, size: 1.3 },
  { prop: 'lantern', x: 2.75, y: ON_NIGHTSTAND, z: -2.2, size: 1.2 },
  { prop: 'palace', x: 2.45, y: 2.05, z: -2.59, size: 1.1 },
  { prop: 'silhouette', x: 2.99, y: 2.1, z: -0.9, turn: -90, size: 1.15 },
  { prop: 'chair', x: -1.6, z: 0.6, turn: 62 },
  { prop: 'basket', x: 0.48, z: -2.2, turn: 12 },
  { prop: 'floor_vase', x: -1.62, z: -2.25 },
  { prop: 'cat', x: 0.08, z: -1.75, turn: 10, size: 1.15 },
];

const CHANGES = [
  { id: 'wardrobe', level: 1, noise: 'door', things: ['wardrobe_door'], open: 152 },
  { id: 'door', level: 1, noise: 'door', things: ['door'], open: 62 },
  { id: 'green_chair', level: 1, noise: 'drag-wood', things: ['chair'], to: { turn: 235 } },
  { id: 'cat', level: 1, noise: 'drag-stone', things: ['cat'], to: { x: 0.05, z: 0.3 } },
  { id: 'someone', level: 2, noise: 'cloth', things: ['someone'], to: { isGone: false } },
  { id: 'bedroom_mirror', level: 2, noise: 'frame', things: ['mirror'], to: { isGone: true } },
  { id: 'suitcases', level: 2, noise: 'suitcase', things: ['suitcases'], to: { isGone: true } },
  { id: 'alarm_clock', level: 2, noise: 'clock', things: ['alarm_clock'], to: { size: 2.6 } },
  { id: 'jugs', level: 3, noise: 'metal', things: ['jug', 'brass_jug'], swap: true },
  { id: 'silhouette', level: 3, noise: 'frame', things: ['silhouette'], to: { isMirrored: true } },
  { id: 'palace', level: 3, noise: 'frame', things: ['palace'], to: { isUpsideDown: true } },
  { id: 'lantern', level: 3, noise: 'metal', things: ['lantern'], to: { isGone: true } },
];

export const BEDROOM = {
  id: 'bedroom',
  air: 'small-clock',
  things: THINGS,
  changes: CHANGES,
  leaves: { door: 1, wardrobe_door: 1 },
  moonFrom: [4.2, 5.6, -7.6],
  herPlaces: [
    { x: 1.2, y: 0.1, z: -3.02, turn: -14 },
    { x: -2.16, z: -2.72, turn: 24 },
    { x: 0.02, z: 2.35 },
  ],
};
