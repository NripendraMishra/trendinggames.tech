// How much a car can take: losing health, the repair kit's slow healing, and what a bump costs.
import { ITEMS } from './items.js';

export const FULL_HEALTH = 100;
const BUMP = { from: 6, full: 24, least: 3, most: 15, rammerSpared: 0.6 }; // m/s, m/s, health, health, share

/** Takes health away and breaks off any healing. Returns how much was lost. */
export function loseHealth(fighter, amount) {
  const lost = Math.min(fighter.health, amount);
  fighter.health -= lost;
  fighter.healLeft = 0;
  return lost;
}

export const canHeal = (fighter) => fighter.health < FULL_HEALTH;

export function startHealing(fighter) {
  fighter.healLeft += ITEMS.repair.heal;
}

export function stepHealing(fighter, dt) {
  if (fighter.healLeft <= 0) return;
  const gain = Math.min(fighter.healLeft, (ITEMS.repair.heal / ITEMS.repair.healTime) * dt, FULL_HEALTH - fighter.health);
  fighter.health += gain;
  fighter.healLeft = canHeal(fighter) ? fighter.healLeft - gain : 0;
}

/** What a bump at this speed costs a car that did nothing to cause it; a nudge costs nothing. */
function bumpCost(speed) {
  if (speed < BUMP.from) return 0;
  return BUMP.least + (BUMP.most - BUMP.least) * Math.min(1, (speed - BUMP.from) / (BUMP.full - BUMP.from));
}

/** Health each of two cars loses, [one, other]. effort: how fast each was driving into the other, in m/s. */
export function bumpDamage(speed, [effort, otherEffort]) {
  const cost = bumpCost(speed);
  const total = effort + otherEffort;
  const share = total > 0 ? effort / total : 0.5;
  return [cost * (1 - BUMP.rammerSpared * share), cost * (1 - BUMP.rammerSpared * (1 - share))]; // ramming has to pay
}
