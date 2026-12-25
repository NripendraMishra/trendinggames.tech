// What stands and hangs in the gallery. What the fields mean stands in hall.js. There is nowhere to hide here.
const [NORTH, SOUTH] = [-1.28, 1.28];
const CONSOLE = { x: 0.1, z: -0.98 };
const ON_CONSOLE = 0.949;

export const GALLERY = [
  { prop: 'sitting-room/console', ...CONSOLE },
  { prop: 'sitting-room/vase', x: -0.42, y: ON_CONSOLE, z: CONSOLE.z },
  { prop: 'sitting-room/bust', x: 0.6, y: ON_CONSOLE, z: CONSOLE.z, turn: 16 },
  { prop: 'study/family_photo', x: 0.1, y: 1.98, z: NORTH, size: 1.05 },
  { prop: 'sitting-room/painting_tall', x: -1.2, y: 1.95, z: NORTH, size: 1.1 },
  { prop: 'sitting-room/oval_photo', x: 1.35, y: 1.9, z: NORTH, size: 1.2 },
  { prop: 'bedroom/silhouette', x: -0.6, y: 1.95, z: SOUTH, turn: 180, size: 1.05 },
  { prop: 'sitting-room/painting_wide', x: 2.7, y: 1.95, z: SOUTH, turn: 180, size: 1.5 },
  { prop: 'bedroom/palace', x: -1.6, y: 1.95, z: SOUTH, turn: 180 },
  { prop: 'sitting-room/tall_table', x: -0.6, z: 1.02 },
  { prop: 'sitting-room/oil_lamp', x: -0.6, y: 0.761, z: 1.02, size: 0.9 },
  { prop: 'bedroom/chair', x: 2.7, z: 0.86, turn: 170 },
];
