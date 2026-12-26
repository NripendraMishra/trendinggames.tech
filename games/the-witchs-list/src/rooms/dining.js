// What stands in the dining room. What the fields mean stands in hall.js.
const ON_CLOTH = 0.814; // the table itself is higher in its model: that is a fold
const UNEVEN = { '-0.42,-0.85': 0.819, '0.42,0.85': 0.819, '-0.42,0.85': 0.791 }; // measured under each plate: aside, along
const TABLE_Z = 0.1;

const chairs = [-0.85, 0, 0.85].flatMap((along) => [
  { prop: 'dining/dining_chair', x: -0.95, z: TABLE_Z + along, turn: 90 },
  { prop: 'dining/dining_chair', x: 0.95, z: TABLE_Z + along, turn: -90 },
]);
const plates = [-0.85, 0, 0.85].flatMap((along) => [-0.42, 0.42].map((aside) => ({ prop: 'dining/plate', x: aside, y: UNEVEN[`${aside},${along}`] ?? ON_CLOTH, z: TABLE_Z + along })));

export const DINING = [
  { prop: 'dining/dining_table', x: 0, z: TABLE_Z, turn: 90, hides: 'under', opens: 0 },
  ...chairs,
  { prop: 'dining/dining_chair', x: 0.1, z: TABLE_Z - 1.62, turn: 8 },
  { prop: 'dining/dining_chair', x: -0.95, z: TABLE_Z + 1.9, turn: 140 }, // someone got up from it
  ...plates,
  { prop: 'dining/candlestick', x: 0, y: ON_CLOTH, z: TABLE_Z - 0.4, size: 1.4 },
  { prop: 'dining/candlestick', x: 0.03, y: ON_CLOTH, z: TABLE_Z + 0.45, size: 1.4 },
  { prop: 'dining/sideboard', x: 2.93, z: -0.55, turn: -90 },
  { prop: 'sitting-room/console', x: 0, z: -3.2 },
  { prop: 'sitting-room/mantel_clock', x: 0, y: 0.949, z: -3.2, size: 1.25, ticks: 'small-clock' },
  { prop: 'kitchen/brass_pot', x: -0.5, y: 0.949, z: -3.2, size: 0.9 },
  { prop: 'sitting-room/painting_tall', x: -3.27, y: 2.0, z: 1.1, turn: 90, size: 1.3 },
  { prop: 'sitting-room/painting_wide', x: -0.9, y: 2.0, z: 3.48, turn: 180, size: 1.8 },
  { prop: 'dining/chandelier', x: 0, y: 3.5, z: TABLE_Z, size: 1.4 },
];
