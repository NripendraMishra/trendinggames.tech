// The rooms of the bungalow, one for every night. A room is made of
// things: what stands where. prop: its name in <id>-props.glb; x: to the right, z: towards the player (the back wall is at
//   -2.6), y: height, in metres; turn: degrees, 0 looks at the player, 90 to the right; size; isGone, isUpsideDown, isMirrored.
//   Each is a thing of its own, so that it can change while the power is off.
// changes: what can change. things: what a click must hit; no thing is in two changes, so they never get into each other's
//   way during a night. level: 1 plain to see, 3 easy to miss. Then one of: to (only what is different), swap (the two
//   things change places; if one is gone, it takes the place of the other), open (degrees, for a leaf).
// leaves: doors that turn on a hinge, and which way they open: 1 or -1.
// moonFrom: where the moon stands, outside the window. herPlaces: hers after one, two and three mistakes.
import { ATTIC } from './attic.js';
import { BEDROOM } from './bedroom.js';
import { KITCHEN } from './kitchen.js';
import { SITTING_ROOM } from './sitting-room.js';
import { STUDY } from './study.js';

export const ROOMS = [SITTING_ROOM, BEDROOM, KITCHEN, STUDY, ATTIC];
