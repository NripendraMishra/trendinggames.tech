// What stands in the cellar. What the fields mean stands in hall.js.
const UNDER_CEILING = 2.48;

export const CELLAR = [
  { prop: 'store/pillar', x: -0.7, z: 0.6 }, // there is only one way out: with these two one can lead her round
  { prop: 'store/pillar', x: 0.95, z: -1.0 },
  { prop: 'store/wine_rack', x: 2.91, z: -0.35, turn: -90 },
  { prop: 'store/wine_rack', x: 2.91, z: 1.4, turn: -90 },
  { prop: 'kitchen/barrel', x: 2.6, z: -2.5, size: 1.05 },
  { prop: 'kitchen/barrel', x: 1.75, z: -2.55, turn: 70 },
  { prop: 'kitchen/barrel', x: 2.62, z: -1.68, turn: 160 },
  { prop: 'attic/bed', x: -2.62, z: -1.95, hides: 'underBed', opens: 90 },
  { prop: 'attic/trunk', x: -0.75, z: -2.68, turn: -4 },
  { prop: 'attic/long_crate', x: -2.75, z: 1.25, turn: 4 },
  { prop: 'attic/lantern', x: -2.75, y: 0.464, z: 1.05, turn: 20 },
  { prop: 'attic/crate', x: -2.6, z: 2.55, turn: -8 },
  { prop: 'attic/jug', x: -2.45, y: 0.35, z: 2.55, turn: 30, size: 1.4 },
  { prop: 'store/spade', x: -3.03, z: 0.1, turn: 90 },
  { prop: 'store/sack', x: -1.75, z: 2.6, turn: 60 },
  { prop: 'store/sack', x: -1.1, z: 2.68, turn: 200, size: 0.85 },
  { prop: 'kitchen/bucket', x: -1.75, z: -2.6, turn: 40 },
  { prop: 'store/cobweb', x: -3.08, y: UNDER_CEILING, z: -2.98 },
  { prop: 'store/cobweb', x: 3.08, y: UNDER_CEILING, z: 2.98, turn: 180, size: 1.1 },
  { prop: 'store/cobweb', x: -3.08, y: UNDER_CEILING, z: 2.98, turn: 90, size: 0.8 },
];
