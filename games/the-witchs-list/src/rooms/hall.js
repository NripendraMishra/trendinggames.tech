// What stands in the hall. prop: its set and name in public/models (<set>-props.glb). x, z: from the middle of the room, to the
// east and to the south; y: height, metres. turn: degrees, 0 looks south, 90 east, 180 north, -90 west. tip: degrees, before that, to its left side. size: 1 as it is.
// isLow: not in the way although it stands on the floor. hides: one can hide 'inside' it, 'under' it, or 'underBed'; opens: on which side (as turn), if not its front.
// ticks: the sound that always comes from it, see ambience.js.
// Of the chain of clues (see chain.js): find: the name under which the thief takes it. case: the name of something one opens; moves: how, { z: metres to the
// front } or { turn: degrees }. within: the case that it lies in, and moves with. isExit: the way out.
const ON_TABLE = 0.761;

export const HALL = [
  { prop: 'hall/main_door', x: 0, z: 3.62, turn: 180, isExit: true },
  { prop: 'hall/bench', x: -2.93, z: 1.3, turn: 90 },
  { prop: 'sitting-room/painting_wide', x: -3.17, y: 2.0, z: 1.3, turn: 90, size: 1.7 },
  { prop: 'sitting-room/console', x: 0.95, z: -3.36, size: 1 },
  { prop: 'sitting-room/mirror', x: 0.95, y: 1.98, z: -3.67, size: 1.8 },
  { prop: 'sitting-room/oil_lamp', x: 1.45, y: 0.949, z: -3.36, size: 0.8 },
  { prop: 'sitting-room/bust', x: 0.5, y: 0.949, z: -3.36, turn: 12 },
  { prop: 'hall/screen', x: 2.45, z: -3.0, turn: -38 },
  { prop: 'sitting-room/tall_table', x: 2.9, z: -1.2 },
  { prop: 'sitting-room/vase', x: 2.9, y: ON_TABLE, z: -1.2, size: 1.1 },
  { prop: 'sitting-room/painting_tall', x: 3.17, y: 2.1, z: -1.2, turn: -90, size: 1.2 },
  { prop: 'bedroom/wardrobe', x: 2.86, z: 2.62, turn: -90, hides: 'inside' },
  { prop: 'sitting-room/oval_photo', x: -3.17, y: 2.0, z: -0.6, turn: 90, size: 1.2 },
  { prop: 'sitting-room/armchair', x: -2.55, z: -1.0, turn: 72 },
  { prop: 'dining/chandelier', x: 0, y: 3.5, z: 0, size: 1.5 },
];
