// First-level guide and small tips. No DOM: it only looks at the game state and says what to show.
// The guide follows the real state (not a fixed script), so it stays right whatever the player does.
import { TXT } from './theme.js';
import { MAX_TIER, WEED, shownOrders, canDeliver, emptyCells, isPlant } from './sim.js';

const name = (t) => TXT.tiers[t].toLowerCase();
const fill = (s, a, b) => s.replaceAll('{a}', a).replaceAll('{b}', b);

/** The next thing to do, for the hand on level 1: { kind: 'bag' | 'merge' | 'sell', from, to, o, text } or null. */
export function guideStep(g) {
  // 1. something an order wants → sell it
  for (const o of shownOrders(g)) {
    const i = g.cells.findIndex((_, k) => canDeliver(g, k, o));
    if (i >= 0) return { kind: 'sell', from: i, o, tier: g.cells[i], text: fill(TXT.tutSell, name(g.cells[i]), '') };
  }
  // 2. a pair → merge the lowest one
  for (let t = 1; t < MAX_TIER; t++) {
    const idx = [];
    g.cells.forEach((v, k) => v === t && idx.push(k));
    if (idx.length >= 2) return { kind: 'merge', from: idx[0], to: idx[1], tier: t, text: fill(TXT.tutMerge, name(t), name(t + 1)) };
  }
  // 3. otherwise → more seeds
  if (emptyCells(g).length) return { kind: 'bag', text: TXT.tutBag };
  return null;
}

/** A short tip for the bottom line on any level, or null. */
export function tipFor(g, weedsPulled, firstRain) {
  if (firstRain && g.time < 7) return TXT.tipRain;
  if (!weedsPulled && g.cells.includes(WEED)) return TXT.tipWeed;
  const plants = g.cells.filter(isPlant).length;
  if (emptyCells(g).length <= 2 && plants > 1) return TXT.tipFull;
  return null;
}
