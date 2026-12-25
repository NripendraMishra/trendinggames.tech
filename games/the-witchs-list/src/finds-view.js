// Shows what of the chain is still there: takes away what was taken, and moves the drawer and the door of the clock.
import { MathUtils } from 'three';

/** finds: see finds.js, chain: see there, house: see house-view.js. Returns { step() }. */
export function createFindsView(finds, chain, house) {
  const smooth = (t) => t * t * (3 - 2 * t);
  const caseOf = new Map(finds.filter(({ kind }) => kind === 'case').map((one) => [one.id, one]));

  function step() {
    for (const { id, kind, room, within, moves } of finds) {
      const thing = kind !== 'exit' && house.named(room, id);
      if (!thing) continue; // its room is not there now
      const { at, turn } = thing.userData;
      const { z = 0, turn: swing = 0 } = moves ?? {};
      if (kind === 'find') thing.visible = !chain.has.has(id);
      if (kind === 'case') thing.rotation.y = turn + MathUtils.degToRad(swing) * smooth(chain.openShare(id));
      const slide = kind === 'case' ? z * smooth(chain.openShare(id)) : (caseOf.get(within)?.moves.z ?? 0) * smooth(chain.openShare(within));
      thing.position.z = at.z + slide;
    }
  }

  return { step };
}
