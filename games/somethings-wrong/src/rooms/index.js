// The rooms of the bungalow, one for every night. A room is made of
// things: what stands where. prop: its name in <id>-props.glb; x: to the right, z: towards the player (the back wall is at
//   -2.6), y: height, in metres; turn: degrees, 0 looks at the player, 90 to the right; size; isGone, isUpsideDown, isMirrored.
//   Each is a thing of its own, so that it can change while the power is off.
// changes: what can change. things: what a click must hit; no thing is in two changes, so they never get into each other's
//   way during a night. level: 1 plain to see, 3 easy to miss. noise: what it sounds like in the dark. Then
//   one of: to (only what is different), swap (the two things change places; if one is gone, it takes the place of the other), open (degrees, for a leaf).
// leaves: doors that turn on a hinge, and which way they open: 1 or -1.
// air: what is heard in this room all the time. The names of the sounds are those of the files in public/sounds.
// moonFrom: where the moon stands, outside the window. herPlaces: hers after one, two and three mistakes.
export { ATTIC } from './attic.js';
export { BEDROOM } from './bedroom.js';
export { KITCHEN } from './kitchen.js';
export { SITTING_ROOM } from './sitting-room.js';
export { STUDY } from './study.js';
