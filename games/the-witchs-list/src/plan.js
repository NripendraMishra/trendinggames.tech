// The house as it is drawn on paper: where the rooms are, their doors, windows and looks. x: to the east, z: to the south,
// metres. Everything else (walls, what is in the way, what can be seen) is made out of this one list.
// No two places have the same x and z, not even on two floors: the cellar and the upper floor lie beside the house, only
// deeper or higher. So who walks, sees, hears or finds a way needs no height; floorAt() is for the eyes alone.
import { ATTIC } from './rooms/attic.js';
import { BEDROOM } from './rooms/bedroom.js';
import { CELLAR } from './rooms/cellar.js';
import { CHILDS_ROOM } from './rooms/childs-room.js';
import { DINING } from './rooms/dining.js';
import { GALLERY } from './rooms/gallery.js';
import { HALL } from './rooms/hall.js';
import { KITCHEN } from './rooms/kitchen.js';
import { LIBRARY } from './rooms/library.js';
import { SITTING_ROOM } from './rooms/sitting-room.js';
import { STAIRS } from './rooms/stairs.js';
import { STORE } from './rooms/store.js';
import { STUDY } from './rooms/study.js';

export const WALL = 0.2; // how thick the walls between the rooms are
const [DEEP, UP, TOP] = [-2.8, 3.7, 7]; // the floors of the cellar, of the upper rooms and of the attic

// x, z: from and to, between the walls. windows: side of the room, at: x or z of its middle in the house. things: see rooms/hall.js.
// look: the names of the pictures in public/pictures; panels: height of the wood on the walls, 0 for none; hasPlanks: on the ceiling.
// floor: how high it lies, 0 if it is not said. eaves: a roof slopes down to this height at its west and east walls. stairs: they fall
// from their floor at z = top to so much lower at z = foot; their look: isVaulted: the ceiling is made like the walls, carpet: on the steps.
export const ROOMS = [
  {
    id: 'hall', x: [0, 6.4], z: [7.2, 14.6], height: 3.5, things: HALL,
    look: { paper: 'wallpaper_trellis', repeat: 1.45, floor: 'herringbone_parquet', panels: 1.1, carpet: { picture: 'carpet_green', x: 3.2, z: 11.4, width: 2.5, depth: 3.75, turn: 90 } },
    windows: [{ side: 'south', at: 0.95, width: 0.75, bottom: 1.25, top: 2.8, isMoonlit: true }, { side: 'south', at: 5.45, width: 0.75, bottom: 1.25, top: 2.8, isMoonlit: true }],
  },
  {
    id: 'sitting-room', x: [6.6, 13.2], z: [7.2, 14], height: 3.5, things: SITTING_ROOM,
    look: { paper: 'wallpaper', repeat: 1.25, floor: 'old_wooden_floor_02', panels: 1, curtain: 0x611813, carpet: { picture: 'carpet', x: 10.1, z: 10.6, width: 3.9, depth: 2.6 } },
    windows: [{ side: 'south', at: 8.4, width: 1.2, bottom: 1.1, top: 2.75, isMoonlit: true }, { side: 'south', at: 11.4, width: 1.2, bottom: 1.1, top: 2.75, isMoonlit: true }],
  },
  {
    id: 'dining', x: [6.6, 13.2], z: [0, 7], height: 3.5, things: DINING,
    look: { paper: 'wallpaper_stripes', repeat: 1.1, floor: 'old_wooden_floor_02', panels: 0.85, curtain: 0x3b4a26, carpet: { picture: 'carpet_blue', x: 9.9, z: 3.6, width: 3.2, depth: 4.8, turn: 90 } },
    windows: [{ side: 'north', at: 8.2, width: 1.1, bottom: 0.95, top: 2.7 }, { side: 'north', at: 11.6, width: 1.1, bottom: 0.95, top: 2.7 }],
  },
  {
    id: 'kitchen', x: [0, 6.4], z: [0, 7], height: 3.2, things: KITCHEN,
    look: { paper: 'limewash', repeat: 3.2, floor: 'floor_tiles_06', panels: 0, beams: [1.2, 2.9, 4.6, 6.3] },
    windows: [{ side: 'north', at: 1.9, width: 0.9, bottom: 1.05, top: 2.4 }, { side: 'north', at: 4.5, width: 0.9, bottom: 1.05, top: 2.4 }],
  },
  {
    id: 'library', x: [13.4, 19], z: [3.5, 10.4], height: 3.5, things: LIBRARY,
    look: { paper: 'wallpaper_plum', repeat: 1.25, floor: 'herringbone_parquet', panels: 1, curtain: 0x3d1a2b, carpet: { picture: 'carpet_green', x: 16.55, z: 8.2, width: 3.3, depth: 2.2 } },
    windows: [{ side: 'south', at: 16.55, width: 1.3, bottom: 1.1, top: 2.8, isMoonlit: true }],
  },
  {
    id: 'store', x: [-4, -0.2], z: [2.4, 7], height: 2.9, things: STORE,
    look: { paper: 'limewash', repeat: 3.2, floor: 'monastery_stone_floor', panels: 0, beams: [0.8, 2.3, 3.8] },
    windows: [{ side: 'west', at: 6.3, width: 0.6, bottom: 1.65, top: 2.35 }],
  },
  {
    id: 'cellar-stairs', x: [-3.8, -2.5], z: [-2.4, 2.2], height: 2.5, things: [], stairs: { top: 1.6, foot: -1.8, low: DEEP },
    look: { paper: 'castle_brick_07', repeat: 1.9, floor: 'monastery_stone_floor', isVaulted: true },
    windows: [],
  },
  {
    id: 'cellar', x: [-7.4, -1.2], z: [-8.6, -2.6], height: 2.5, floor: DEEP, things: CELLAR,
    look: { paper: 'castle_brick_07', repeat: 1.9, floor: 'monastery_stone_floor', panels: 0, hasPlanks: true, beams: [0.75, 2.25, 3.75, 5.25] },
    windows: [],
  },
  {
    id: 'stairs', x: [-1.6, -0.2], z: [7.9, 15.2], height: 2.7, floor: UP, things: STAIRS, stairs: { top: 13.9, foot: 9.3, low: -UP },
    look: { paper: 'wallpaper_moss', repeat: 1.25, floor: 'old_wooden_floor_02', carpet: 'runner' },
    windows: [],
  },
  {
    id: 'gallery', x: [-9.4, -1.8], z: [13.4, 16], height: 3.2, floor: UP, things: GALLERY,
    look: { paper: 'wallpaper_moss', repeat: 1.25, floor: 'old_wooden_floor_02', panels: 1, curtain: 0x2c3324, carpet: { picture: 'runner', x: -5.6, z: 14.7, width: 6.9, depth: 1.2, turn: 90, times: 3 } },
    windows: [{ side: 'west', at: 14.7, width: 1.1, bottom: 0.8, top: 2.6, isMoonlit: true }],
  },
  {
    id: 'study', x: [-6.4, -1.8], z: [7.6, 13.2], height: 3.2, floor: UP, things: STUDY,
    look: { paper: 'wallpaper_trellis', repeat: 1.45, floor: 'herringbone_parquet', panels: 1.1, curtain: 0x4a4422, carpet: { picture: 'carpet_green', x: -4.1, z: 10.6, width: 3, depth: 2 } },
    windows: [{ side: 'north', at: -4.1, width: 1.1, bottom: 1.05, top: 2.6 }],
  },
  {
    id: 'bedroom', x: [-11.9, -6.6], z: [7.6, 13.2], height: 3.2, floor: UP, things: BEDROOM,
    look: { paper: 'wallpaper_stripes', repeat: 1.1, floor: 'old_wooden_floor_02', panels: 0.85, curtain: 0x5a3a1c, carpet: { picture: 'carpet_blue', x: -9.3, z: 11, width: 3.3, depth: 2.2 } },
    windows: [{ side: 'west', at: 10.9, width: 1.2, bottom: 0.9, top: 2.6, isMoonlit: true }],
  },
  {
    id: 'childs-room', x: [-7.3, -2.6], z: [16.2, 21], height: 3, floor: UP, things: CHILDS_ROOM,
    look: { paper: 'wallpaper_nursery', repeat: 1.5, floor: 'old_wooden_floor_02', panels: 0.7, curtain: 0x5c5a3e, carpet: { picture: 'carpet', x: -4.9, z: 18.7, width: 2.3, depth: 1.55 } },
    windows: [{ side: 'south', at: -4.75, width: 1.1, bottom: 0.85, top: 2.45, isMoonlit: true }],
  },
  {
    id: 'attic-stairs', x: [-9.2, -7.9], z: [16.2, 22.2], height: 2.5, floor: TOP, things: [], stairs: { top: 21.2, foot: 17.1, low: UP - TOP },
    look: { paper: 'weathered_planks', repeat: 2, floor: 'old_planks_02', isVaulted: true },
    windows: [],
  },
  {
    id: 'attic', x: [-11.7, -5.4], z: [22.4, 28.4], height: 3.7, eaves: 1.35, floor: TOP, things: ATTIC,
    look: { paper: 'weathered_planks', repeat: 2, floor: 'old_planks_02', panels: 0, beams: [0.55, 1.6, 2.65, 3.7, 4.75, 5.6] },
    windows: [{ side: 'south', at: -8.55, width: 0.9, bottom: 0.9, top: 2.1, isMoonlit: true }],
  },
];

// x, z: the middle of the doorway. across: the way one walks through it. hinge: -1 at its west or north end, 1 at the other one.
// lock: locked until the thief has the key of that name; the two doors of the library have the same.
// creak: 'old' or 'heavy', if it does not sound like the others.
export const DOORS = [
  { id: 'hall-sitting', rooms: ['hall', 'sitting-room'], x: 6.5, z: 11.6, across: 'x', hinge: 1 },
  { id: 'sitting-dining', rooms: ['sitting-room', 'dining'], x: 11.5, z: 7.1, across: 'z', hinge: -1 },
  { id: 'dining-kitchen', rooms: ['dining', 'kitchen'], x: 6.5, z: 2.2, across: 'x', hinge: -1, creak: 'old' },
  { id: 'kitchen-hall', rooms: ['kitchen', 'hall'], x: 1.6, z: 7.1, across: 'z', hinge: 1 },
  { id: 'sitting-library', rooms: ['sitting-room', 'library'], x: 13.3, z: 9.7, across: 'x', hinge: 1, lock: 'library' },
  { id: 'dining-library', rooms: ['dining', 'library'], x: 13.3, z: 4.65, across: 'x', hinge: -1, lock: 'library' },
  { id: 'kitchen-store', rooms: ['kitchen', 'store'], x: -0.1, z: 5.5, across: 'x', hinge: -1, creak: 'old' },
  { id: 'store-stairs', rooms: ['store', 'cellar-stairs'], x: -3.15, z: 2.3, across: 'z', hinge: -1, lock: 'cellar', creak: 'heavy' },
  { id: 'gallery-study', rooms: ['gallery', 'study'], x: -3, z: 13.3, across: 'z', hinge: 1, floor: UP },
  { id: 'gallery-bedroom', rooms: ['gallery', 'bedroom'], x: -8, z: 13.3, across: 'z', hinge: -1, floor: UP },
  { id: 'bedroom-study', rooms: ['bedroom', 'study'], x: -6.5, z: 9.6, across: 'x', hinge: -1, floor: UP, creak: 'old' },
  { id: 'gallery-child', rooms: ['gallery', 'childs-room'], x: -4.6, z: 16.1, across: 'z', hinge: -1, floor: UP, creak: 'old' },
  { id: 'gallery-attic', rooms: ['gallery', 'attic-stairs'], x: -8.55, z: 16.1, across: 'z', hinge: -1, floor: UP, lock: 'attic', creak: 'heavy' },
];
/** Doorways that never had a door. */
export const ARCHES = [
  { id: 'stairs-cellar', rooms: ['cellar-stairs', 'cellar'], x: -3.15, z: -2.5, across: 'z', floor: DEEP },
  { id: 'hall-stairs', rooms: ['hall', 'stairs'], x: -0.1, z: 8.6, across: 'x' },
  { id: 'stairs-gallery', rooms: ['stairs', 'gallery'], x: -1.7, z: 14.5, across: 'x', floor: UP },
  { id: 'stairs-attic', rooms: ['attic-stairs', 'attic'], x: -8.55, z: 22.3, across: 'z', floor: TOP },
];
export const PASSAGES = [...DOORS, ...ARCHES];
export const DOORWAY = { width: 1.1, height: 2.3 };

// The way out, in the south wall of the hall. The wall is open behind it, round at its top: a circle, its middle so high (arch) and so wide.
// Nobody walks through: for walking and for her eyes the wall is whole.
export const MAIN_DOOR = { room: 'hall', side: 'south', x: 3.2, z: 14.6, width: 1.88, arch: { height: 1.75, radius: 1.16 } };

// Just inside the main door, with the back to it. yaw 0 looks north.
export const START = { x: 3.2, z: 13.5, yaw: 0 };

export const roomOf = (id) => ROOMS.find((room) => room.id === id);

/** The room at a place, or the one before while one stands in a doorway. */
export function roomAt(x, z, before) {
  return ROOMS.find((room) => x >= room.x[0] && x <= room.x[1] && z >= room.z[0] && z <= room.z[1]) ?? before;
}

/** How high the floor lies at a place. */
export function floorAt(x, z) {
  const room = roomAt(x, z);
  if (!room) return PASSAGES.reduce((best, one) => (Math.hypot(one.x - x, one.z - z) < Math.hypot(best.x - x, best.z - z) ? one : best)).floor ?? 0;
  if (!room.stairs) return room.floor ?? 0;
  const { top, foot, low } = room.stairs;
  return (room.floor ?? 0) + low * Math.max(0, Math.min(1, (z - top) / (foot - top)));
}

/** All rooms that something at a place may be seen from: in a doorway it is in both. */
export const roomsRound = (x, z, wide) => ROOMS.filter((room) => x > room.x[0] - wide && x < room.x[1] + wide && z > room.z[0] - wide && z < room.z[1] + wide);
