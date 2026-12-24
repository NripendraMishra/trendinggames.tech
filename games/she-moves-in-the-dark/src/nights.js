// The five nights in a row: every night a room of its own, less time to find what changed, and more of the changes that
// are easy to miss. The rules only: no picture, no clicks.
import { IS_ITCH, ITCH_NIGHTS } from './itch.js';
import { ATTIC, BEDROOM, KITCHEN, SITTING_ROOM, STUDY } from './rooms/index.js';

// search: seconds to find what changed; hiding: how much oftener a change comes than one that is a level easier to see.
const ALL = [
  { room: SITTING_ROOM, search: 15, hiding: 0.5 },
  { room: BEDROOM, search: 14, hiding: 0.8 },
  { room: KITCHEN, search: 13, hiding: 1.2 },
  { room: STUDY, search: 12, hiding: 2 },
  { room: ATTIC, search: 11, hiding: 3.5 },
];
export const NIGHTS = IS_ITCH ? ALL.slice(0, ITCH_NIGHTS) : ALL;

export const isLast = (at) => at === NIGHTS.length - 1;

/** at: the place of a night in NIGHTS, phase: how it ended. A lost night comes again; after the last one it all starts anew. */
export function nightAfter(at, phase) {
  if (phase !== 'won') return at;
  return isLast(at) ? 0 : at + 1;
}
