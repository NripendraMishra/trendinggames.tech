// What stands in the bedroom of the mistress. What the fields mean stands in hall.js.
const BED = { x: -0.45, z: -1.76 };
const ON_NIGHTSTAND = 0.7;
const ON_WARDROBE = 2.21;
const ON_COMMODE = 1.212;
const COMMODE = { x: -0.95, z: 2.48 };

export const BEDROOM = [
  { prop: 'bedroom/bed', ...BED },
  { prop: 'bedroom/nightstand', x: BED.x - 1.1, z: -2.56 },
  { prop: 'bedroom/lantern', x: BED.x - 1.1, y: ON_NIGHTSTAND, z: -2.56, size: 1.2 },
  { prop: 'bedroom/nightstand', x: BED.x + 1.1, z: -2.56 },
  { prop: 'bedroom/alarm_clock', x: BED.x + 1.05, y: ON_NIGHTSTAND, z: -2.5, turn: -12, size: 1.3, ticks: 'small-clock' },
  { prop: 'bedroom/palace', x: BED.x, y: 2.15, z: -2.78, size: 1.2 },
  { prop: 'bedroom/wardrobe', x: 2.32, z: 0.85, turn: -90, hides: 'inside' },
  { prop: 'bedroom/suitcases', x: 2.35, y: ON_WARDROBE, z: 0.85, turn: -90, size: 0.72 },
  { prop: 'bedroom/commode', ...COMMODE, turn: 180 },
  { prop: 'bedroom/mirror', x: COMMODE.x, y: 2.0, z: 2.78, turn: 180, size: 1.5 },
  { prop: 'bedroom/jug', x: COMMODE.x + 0.42, y: ON_COMMODE, z: COMMODE.z, turn: 200 },
  { prop: 'bedroom/photo', x: COMMODE.x - 0.4, y: ON_COMMODE, z: COMMODE.z, turn: 75 },
  { prop: 'bedroom/brass_jug', x: COMMODE.x - 0.15, y: ON_COMMODE, z: COMMODE.z + 0.08, size: 0.6 },
  { prop: 'chain/comb', x: COMMODE.x + 0.1, y: ON_COMMODE, z: COMMODE.z - 0.12, turn: 172, find: 'comb' },
  { prop: 'bedroom/chair', x: -1.05, z: 1.35, turn: 24 },
  { prop: 'bedroom/floor_vase', x: -2.4, z: 2.5 },
  { prop: 'bedroom/basket', x: 1.55, z: -2.45, turn: 12 },
  { prop: 'bedroom/cat', x: 2.35, z: -2.4, turn: -40, size: 1.15 },
  { prop: 'sitting-room/oval_photo', x: 1.7, y: 2.0, z: -2.78, size: 1.3 },
];
