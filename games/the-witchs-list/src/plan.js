// The house as it is drawn on paper: where the rooms are, their doors, windows and looks. x: to the east, z: to the south,
// metres. Everything else (walls, what is in the way, what can be seen) is made out of this one list.
import { DINING } from './rooms/dining.js';
import { HALL } from './rooms/hall.js';
import { KITCHEN } from './rooms/kitchen.js';
import { SITTING_ROOM } from './rooms/sitting-room.js';

export const WALL = 0.2; // how thick the walls between the rooms are

// x, z: from and to, between the walls. windows: side of the room, at: x or z of its middle in the house. things: see rooms/hall.js.
// look: the names of the pictures in public/pictures; panels: height of the wood on the walls, 0 for none.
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
];

// x, z: the middle of the doorway. across: the way one walks through it. hinge: -1 at its west or north end, 1 at the other one.
export const DOORS = [
  { id: 'hall-sitting', rooms: ['hall', 'sitting-room'], x: 6.5, z: 11.6, across: 'x', hinge: 1 },
  { id: 'sitting-dining', rooms: ['sitting-room', 'dining'], x: 11.5, z: 7.1, across: 'z', hinge: 1 },
  { id: 'dining-kitchen', rooms: ['dining', 'kitchen'], x: 6.5, z: 2.2, across: 'x', hinge: -1 },
  { id: 'kitchen-hall', rooms: ['kitchen', 'hall'], x: 1.6, z: 7.1, across: 'z', hinge: -1 },
];
export const DOORWAY = { width: 1.1, height: 2.3 };

// Just inside the main door, with the back to it. yaw 0 looks north.
export const START = { x: 3.2, z: 13.5, yaw: 0 };

export const roomOf = (id) => ROOMS.find((room) => room.id === id);

/** The room at a place, or the one before while one stands in a doorway. */
export function roomAt(x, z, before) {
  return ROOMS.find((room) => x >= room.x[0] && x <= room.x[1] && z >= room.z[0] && z <= room.z[1]) ?? before;
}

/** All rooms that something at a place may be seen from: in a doorway it is in both. */
export const roomsRound = (x, z, wide) => ROOMS.filter((room) => x > room.x[0] - wide && x < room.x[1] + wide && z > room.z[0] - wide && z < room.z[1] + wide);
