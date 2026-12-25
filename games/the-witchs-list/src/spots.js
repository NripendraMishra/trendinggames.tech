// Where valuables and matches may lie, by room. Each night draws lots: see loot.js. x, z: from the middle of the room, y: above its floor, both measured on
// the furniture of rooms/<room>.js: who moves that moves these. turn: degrees, as there. size: of the largest thing that has room there, see loot.js.
const [SMALL, MEDIUM, LARGE] = [1, 2, 3];

export const SPOTS = {
  hall: [
    { x: 0.95, y: 0.949, z: -3.42, size: LARGE }, // console
    { x: -2.95, y: 0.651, z: 1.21, turn: 90, size: MEDIUM }, // bench
    { x: -2.43, y: 0.5, z: -0.97, turn: 72, size: SMALL }, // armchair
  ],
  'sitting-room': [
    { x: 0.45, y: 0.446, z: -0.49, turn: 180, size: MEDIUM }, // coffee table
    { x: -0.19, y: 0.446, z: -0.17, turn: -90, size: MEDIUM },
    { x: 1.55, y: 0.432, z: 0.49, turn: -62, size: SMALL }, // rocking chair
    { x: -0.39, y: 0.451, z: 1.11, turn: 180, size: MEDIUM }, // sofa
    { x: -1.47, y: 0.5, z: -0.53, turn: 78, size: SMALL }, // armchair
  ],
  dining: [
    { x: 0.05, y: 0.82, z: -0.79, turn: 180, size: LARGE }, // table
    { x: -0.05, y: 0.826, z: 0.1, turn: 90, size: LARGE },
    { x: 0.29, y: 0.814, z: 0.37, turn: 90, size: MEDIUM },
    { x: 0.35, y: 0.949, z: -3.25, size: MEDIUM }, // console
    { x: 2.73, y: 0.912, z: -1.23, turn: -90, size: SMALL }, // sideboard
    { x: 2.73, y: 0.912, z: -0.03, turn: -90, size: SMALL },
    { x: 0.09, y: 0.454, z: -1.45, turn: 180, size: SMALL }, // chairs
    { x: -0.87, y: 0.454, z: 0.05, turn: -90, size: SMALL },
  ],
  kitchen: [
    { x: -2.61, y: 0.85, z: -0.47, turn: 90, size: LARGE }, // hearth
    { x: -2.61, y: 0.85, z: 0.23, turn: 90, size: MEDIUM },
    { x: 1.37, y: 0.818, z: 0.89, turn: 20, size: LARGE }, // table
    { x: -0.29, y: 0.815, z: 0.51, turn: -90, size: MEDIUM },
    { x: 2.65, y: 0.795, z: 2.83, turn: 210, size: MEDIUM }, // barrel
    { x: 1.01, y: 1.109, z: 2.99, turn: 180, size: LARGE }, // dresser
    { x: 1.39, y: 1.109, z: 2.99, turn: 180, size: MEDIUM },
    { x: -0.23, y: 0.521, z: 1.43, size: SMALL }, // stool
  ],
  store: [
    { x: -1.5, y: 0.965, z: -0.35, turn: 90, size: MEDIUM }, // the shelf in the west
    { x: -1.5, y: 0.655, z: 0.06, turn: 90, size: SMALL },
    { x: -1.5, y: 1.275, z: 0.2, turn: 90, size: SMALL },
    { x: -0.42, y: 0.965, z: 1.92, turn: 180, size: MEDIUM }, // the shelf in the south
    { x: -1.15, y: 1.275, z: 1.92, turn: 180, size: LARGE },
    { x: -0.6, y: 0.655, z: 1.92, turn: 180, size: SMALL },
    { x: 1.63, y: 0.336, z: -0.29, turn: -90, size: SMALL }, // crate
    { x: 1.45, y: 0.795, z: 1.79, turn: 200, size: LARGE }, // barrel
  ],
  library: [
    { x: -0.51, y: 0.802, z: 1.5, turn: -90, size: LARGE }, // table
    { x: 1.21, y: 0.802, z: 1.24, turn: 90, size: MEDIUM },
    { x: 0.97, y: 0.802, z: 1.56, turn: 0, size: SMALL },
    { x: -2.29, y: 0.66, z: 1.4, turn: 82, size: MEDIUM }, // armchair
  ],
  cellar: [
    { x: 2.59, y: 0.878, z: -2.59, turn: -40, size: LARGE }, // barrels
    { x: 2.73, y: 0.837, z: -1.67, turn: -90, size: MEDIUM },
    { x: -2.63, y: 0.464, z: 1.63, turn: 90, size: SMALL }, // long crate
    { x: -2.75, y: 0.336, z: 2.47, turn: 120, size: MEDIUM }, // crate
  ],
  gallery: [
    { x: 0.23, y: 0.949, z: -1.03, size: MEDIUM }, // console
    { x: 2.71, y: 0.468, z: 0.81, turn: 170, size: SMALL }, // chair
  ],
  study: [
    { x: 0.75, y: 0.782, z: -1.45, turn: 180, size: MEDIUM }, // desk
    { x: -0.35, y: 0.782, z: -0.89, turn: 0, size: SMALL },
    { x: -1.73, y: 0.66, z: 2.09, turn: 130, size: MEDIUM }, // armchair
    { x: 1.41, y: 0.482, z: -2.35, turn: -35, size: SMALL }, // chair
  ],
  bedroom: [
    { x: -0.1, y: 0.443, z: -1.55, turn: 60, size: LARGE }, // bed
    { x: -0.86, y: 0.441, z: -0.93, turn: -30, size: SMALL },
    { x: -1.44, y: 1.213, z: 2.63, turn: 180, size: SMALL }, // commode
    { x: 0.72, y: 0.7, z: -2.65, size: SMALL }, // nightstand
  ],
  'childs-room': [
    { x: -1.86, y: 0.516, z: 0.97, turn: 90, size: MEDIUM }, // bed
    { x: 2.02, y: 0.463, z: 1.93, turn: -120, size: SMALL }, // stool
  ],
  attic: [
    { x: -2.66, y: 0.464, z: 1.11, turn: 90, size: MEDIUM }, // long crate
    { x: 2.4, y: 0.615, z: 0.93, turn: -84, size: SMALL }, // trunk
  ],
};
