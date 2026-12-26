// The old house stirs by itself now and then, a few rooms away: something creaks, scratches, runs. It means nothing, and it never sounds like
// the mistress. While she is near or hunts the house is still: what is heard then is her. Rules only, no sound.
import { hearingOf } from './hearing.js';
import { ROOMS } from './plan.js';

export const NOISES = {
  hall: ['timber', 'window'],
  'sitting-room': ['rocking-chair', 'timber'],
  dining: ['china', 'drag-wood'],
  kitchen: ['metal', 'china'],
  library: ['books'],
  store: ['rat', 'scratching'],
  cellar: ['scratching', 'metal'],
  gallery: ['steps-above', 'timber'],
  study: ['books', 'timber'],
  bedroom: ['drag-wood', 'window'],
  'childs-room': ['small-feet', 'rocking-chair'],
  attic: ['steps-above', 'scratching', 'rat'],
};
export const APART = { least: 35, most: 85 }; // seconds between two of them
export const FROM = { least: 4, most: 16 }; // metres it is away, see hearing.js
export const HER_WAY = 10; // metres: when she is nearer than this it is still
const CORNER = 0.7; // share of the room that it may come from

/** Returns { step(dt, ear, doors, distance, isHunting): { name, metres, turn, isApart } when there is a noise, or null }. distance: to the mistress. */
export function createUnease(random = Math.random) {
  const pause = () => APART.least + random() * (APART.most - APART.least);
  const any = (list) => list[Math.floor(random() * list.length)];
  let wait = pause();
  let last = '';

  function step(dt, ear, doors, distance, isHunting) {
    wait -= dt;
    if (wait > 0 || isHunting || distance < HER_WAY) return null;
    wait = pause();
    const rooms = ROOMS.filter(({ id }) => NOISES[id]).map((room) => ({ names: NOISES[room.id].filter((name) => name !== last), ...hearingOf(somewhereIn(room), ear, doors) }));
    const fitting = rooms.filter(({ names, metres, isApart }) => names.length && isApart && metres > FROM.least && metres < FROM.most);
    if (!fitting.length) return null;
    const { names, ...heard } = any(fitting);
    last = any(names);
    return { name: last, ...heard };
  }

  const within = ([from, to]) => (from + to) / 2 + (random() - 0.5) * CORNER * (to - from);
  const somewhereIn = ({ x, z }) => ({ x: within(x), z: within(z) });

  return { step };
}
