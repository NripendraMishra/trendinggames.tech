// The empty hotel: a light goes on in one of its rooms, with somebody at the window. Then in the next one, and the next,
// and then in all of them at once. Plain logic, no Three.js or DOM.
// The course says where: town.hotel: { wakesAt (metres along) }.
export const ROOMS = 10;
const WALK = [1, 2, 4, 3, 5, 8, 7, 6]; // the rooms in which she shows herself, one after the other
const EVERY = 0.46; // seconds
const DARK = 0.5; // seconds between the last of them and all at once
const ALL = 0.75; // seconds

/** Returns { lit: [true or false for each room], step(dt, carS), goTo(s) }. step answers: [{ name: 'lights', 'fills' or 'leaves', kind: 'hotel' }]. */
export function createRooms(hotel) {
  const lit = Array(ROOMS).fill(false);
  let age = null; // seconds since it began
  let shown = -1; // how many of her rooms have been lit

  function goTo(s) {
    age = !hotel || hotel.wakesAt <= s ? Infinity : null;
    shown = -1;
    lit.fill(false);
  }

  function step(dt, carS) {
    if (age === Infinity || (age === null && carS < hotel.wakesAt)) return [];
    age = (age ?? 0) + dt;
    const room = Math.floor(age / EVERY);
    const after = age - WALK.length * EVERY - DARK;
    if (after > ALL) {
      goTo(Infinity);
      return [{ name: 'leaves', kind: 'hotel' }];
    }
    if (after >= 0) {
      const isNew = !lit[0];
      lit.fill(true);
      return isNew ? [{ name: 'fills', kind: 'hotel' }] : [];
    }
    if (room === shown) return [];
    shown = room;
    lit.fill(false);
    if (room >= WALK.length) return [];
    lit[WALK[room]] = true;
    return [{ name: 'lights', kind: 'hotel' }];
  }

  goTo(0);
  return { lit, step, goTo };
}
