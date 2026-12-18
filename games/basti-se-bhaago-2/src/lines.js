// What is heard or thought on the way. Plain logic. A line belongs to a piece of road, not to a moment, so a new try
// further back brings it again.
import { isShown } from './keepsakes.js';

const RIDES_SPEAKS = 4.2; // seconds that she sits there before she says a word

/** lines: [{ from, to, speaker, text }], from and to in metres along the road. Returns the one for this place, or null. */
export const lineAt = (lines, s) => lines.find(({ from, to }) => s >= from && s < to) ?? null;

/** What belongs to this moment of the run, or null. What is said for a reason of its own comes before the piece of road. */
export function lineNow({ tank, naina: { place, age, says }, keepsake, car: { s } }, course) {
  if (tank.isHolding()) return course.fuel.says;
  if (isShown(keepsake)) return keepsake.says;
  if (place === 'rides') return age > RIDES_SPEAKS ? says : null;
  return lineAt(course.lines, s);
}
