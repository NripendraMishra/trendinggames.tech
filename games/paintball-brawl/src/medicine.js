// The medicine packs lying in the yard. A pack gives a part of the body back to the player's own team, so it helps only
// as long as the player has not joined another one: from then on the new colour is the own one.
import { FULL, cleanBody } from './body-paint.js';

export const MEDICINE = { heal: 50, wait: 20 }; // share of a body; seconds until a new pack lies there
const REACH = { metres: 1.1, height: 1.2 };

/** places: [{ x, y, z }]. wait: seconds until the pack is there, 0: it can be taken. */
export const createMedicines = (places) => places.map(({ x, y, z }) => ({ x, y, z, wait: 0 }));

const isInReach = (pack, { x, y, z }) => Math.hypot(pack.x - x, pack.z - z) < REACH.metres && Math.abs(pack.y - y) < REACH.height;

/** One step on. A clean player leaves the pack for others. Returns a healed event per pack taken. */
export function stepMedicines(medicines, players, dt) {
  const events = [];
  for (const pack of medicines) {
    pack.wait = Math.max(0, pack.wait - dt);
    if (pack.wait > 0) continue;
    const taker = players.find((player) => isInReach(pack, player) && player.paint.shares[player.paint.team] < FULL);
    if (!taker) continue;
    cleanBody(taker.paint, MEDICINE.heal);
    pack.wait = MEDICINE.wait;
    events.push({ kind: 'healed', player: taker.id });
  }
  return events;
}

/** The nearest pack that can be taken now, or undefined. */
export function nearestMedicine(medicines, { x, y, z }) {
  const way = (pack) => Math.hypot(pack.x - x, pack.z - z) + Math.abs(pack.y - y) * 3; // up to a roof is a detour
  return medicines.filter(({ wait }) => wait === 0).sort((a, b) => way(a) - way(b))[0];
}
