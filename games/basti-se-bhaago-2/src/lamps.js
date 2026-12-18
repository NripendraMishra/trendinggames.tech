// The tunnel's own lights: the bulbs along its roof, and the lamps of the old car that never came out. Plain logic, no
// Three.js or DOM. Some bulbs are steady, some stutter, some have been dead for years.
// The course says when they do more than that:
//   blackouts: [{ at, to }]  - as the car comes to 'at', the bulbs from there to 'to' die one by one, the farthest first:
//                              the dark comes towards the car
//   wrecks: [{ s, offset, wakesAt }] - as the car comes to 'wakesAt', the old car's lamps go on and its horn sounds; without it, it only stands there
import { createRandom } from './random.js';

export const BULB_EVERY = 22; // metres
const FIRST = 12; // metres inside the tunnel's mouth
const SHARES = { dead: 0.22, faulty: 0.3 };
const DIES_EVERY = 0.3; // seconds from one bulb to the next
const STARTS = 14; // metres ahead of the car: the nearest bulb that dies
const WAKE = { lasts: 2.6, stutters: 0.5 }; // seconds

/** Returns { bulbs, wrecks, step(dt, carS), goTo(s) }. Each bulb and wreck: { s, light (0 to 1) }. step answers what happened: [{ name, kind }]. */
export function createLamps(road, { blackouts = [], wrecks = [] }) {
  const random = createRandom(19);
  const bulbs = road.tunnels.flatMap(({ from, to }) => Array.from({ length: Math.floor((to - from - 2 * FIRST) / BULB_EVERY) + 1 }, (_, i) => {
    const s = from + FIRST + i * BULB_EVERY;
    const luck = random();
    const isLast = blackouts.some((one) => s >= one.at && s <= one.to); // those that are to die must be lit before
    return { s, kind: isLast || luck > SHARES.dead + SHARES.faulty ? 'steady' : luck < SHARES.dead ? 'dead' : 'faulty', phase: random() * 100, diesAt: Infinity, light: 0 };
  }));
  const old = wrecks.filter(({ wakesAt }) => wakesAt !== undefined).map((wreck) => ({ ...wreck, wokenFor: null, light: 0 }));
  let time = 0;
  let begun = new Set();

  function goTo(s) {
    time = 0;
    begun = new Set(blackouts.filter(({ at }) => at <= s));
    for (const bulb of bulbs) {
      const isDead = [...begun].some((one) => isIn(bulb, one));
      Object.assign(bulb, { diesAt: isDead ? -1 : Infinity });
      bulb.light = lightOf(bulb);
    }
    for (const wreck of old) Object.assign(wreck, { wokenFor: wreck.wakesAt <= s ? WAKE.lasts : null, light: 0 });
  }

  const isIn = ({ s }, { at, to }) => s > at + STARTS && s <= to;

  function step(dt, carS) {
    const events = [];
    time += dt;
    for (const blackout of blackouts) {
      if (begun.has(blackout) || carS < blackout.at) continue;
      begun.add(blackout);
      bulbs.filter((bulb) => isIn(bulb, blackout)).reverse().forEach((bulb, i) => (bulb.diesAt = time + i * DIES_EVERY));
    }
    for (const bulb of bulbs) {
      if (bulb.diesAt <= time && bulb.diesAt > time - dt) events.push({ name: 'dies', kind: 'bulb' });
      bulb.light = lightOf(bulb);
    }
    for (const wreck of old) {
      if (wreck.wokenFor === null) {
        if (carS < wreck.wakesAt) continue;
        wreck.wokenFor = 0;
        events.push({ name: 'wakes', kind: 'wreck' });
      }
      wreck.wokenFor += dt;
      const left = WAKE.lasts - wreck.wokenFor;
      wreck.light = left <= 0 ? 0 : left < WAKE.stutters ? Number(Math.sin(left * 60) > 0) * 0.6 : 1;
    }
    return events;
  }

  function lightOf({ kind, phase, diesAt }) {
    if (kind === 'dead' || diesAt <= time) return 0;
    if (kind === 'steady') return 1;
    // a loose contact: mostly on, dimmed now and then, and slow enough to harm no one
    const contact = Math.sin(time * 2.3 + phase) + Math.sin(time * 5.1 + phase * 2);
    return contact > -0.2 ? 0.85 : contact > -1.1 ? 0.3 : 0;
  }

  goTo(0);
  return { bulbs, wrecks: old, step, goTo };
}
