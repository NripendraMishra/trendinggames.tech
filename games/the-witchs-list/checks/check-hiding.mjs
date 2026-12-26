// Hiding: every place can be reached and left, she does not find who hid unseen, and pulls out whom she saw go in.
import { createNight } from '../src/night.js';
import { HER_RADIUS } from '../src/mistress.js';
import { ROOMS, roomOf, START } from '../src/plan.js';
import { isBetween, middleOf } from '../src/solids.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { apart, caughtOf, dice, mean, percent, play, STILL, towards } from './wanderer.mjs';

const DT = 1 / 60;
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const AWAY = { x: 9.9, z: 1.1, yaw: 0 };

/** A night with the thief before a nook, looking at it, and her standing somewhere for ever. */
function before(place, her) {
  const night = createNight({ isUnlocked: true }, dice(5));
  const nook = night.nooks.find(({ room }) => room === place);
  night.thief.standAt({ ...nook.front, yaw: towards(nook.front, nook) });
  night.mistress.standAt(her(nook), 1000);
  night.step(DT, { ...STILL, yaw: night.thief.yaw });
  return { night, nook };
}
/** Lets time pass. Returns what happened: [[name, detail, second]]. */
function pass(night, seconds, controls = {}) {
  const all = [];
  for (let t = 0; t < seconds && night.phase === 'free'; t += DT) all.push(...night.step(DT, { ...STILL, yaw: night.thief.yaw, ...controls, hand: t === 0 && controls.hand }).map((one) => [...one, t]));
  return all;
}

const nooks = createNight().nooks;
expect(ROOMS.filter(({ id, stairs }) => !stairs && id !== 'gallery').every(({ id }) => nooks.some(({ room }) => room === id)), `a hiding place in every room but the stairs and the gallery: ${nooks.map(({ room, kind }) => `${room} (${kind})`).join(', ')}`);

for (const { room } of nooks) {
  const far = () => (room === 'dining' ? { x: 1, z: 13, yaw: 0 } : AWAY);
  // 1. In and out.
  const { night, nook } = before(room, far);
  const [hers, thiefs] = [HER_RADIUS, RADIUS].map((radius) => createWays(night.walls, radius));
  const isThere = [hers, thiefs].every((ways) => apart(ways.to(START, nook.front).at(-1), nook.front) < 0.15);
  expect(isThere && night.nook === nook, `${room}: thief and mistress get to it, and the hand reaches it`);
  pass(night, 1.2, { hand: true });
  expect(night.hiding.isHidden && night.thief.height === nook.height && !night.candle.isLit, `${room}: in it, the candle out`);
  pass(night, 1, { yaw: nook.yaw + 3, candle: true });
  expect(Math.abs(Math.sin((night.thief.yaw - nook.yaw) / 2)) <= Math.sin(nook.turn / 2) + 1e-6 && night.candle.state === 'out', `${room}: one cannot look all round or strike a match in there`);
  pass(night, 1, { hand: true });
  const at = { x: night.thief.x, z: night.thief.z };
  pass(night, 1, { ahead: 1 });
  expect(!night.hiding.nook && night.thief.height === EYES && apart(at, nook.front) < 0.05 && apart(night.thief, at) > 0.5, `${room}: out again, and walks on`);

  // 2. Unseen: she may stand right before it, or come hunting and look for them, and does not find them.
  const one = before(room, far);
  pass(one.night, 1.2, { hand: true });
  one.night.mistress.standAt({ ...one.nook.front, yaw: one.nook.yaw + Math.PI }, 1000);
  expect(pass(one.night, 20).every(([what]) => what !== 'saw' && what !== 'caught'), `${room}: she stands before it for 20 s and does not find them`);
  const other = before(room, far);
  pass(other.night, 1.2, { hand: true });
  other.night.mistress.hunt(other.nook.front);
  let [nearest, stood, isGone, story] = [Infinity, 0, false, []];
  for (let t = 0; t < 60 && !isGone; t += 0.25) {
    story.push(...pass(other.night, 0.25));
    const distance = apart(other.night.mistress, other.nook.front);
    nearest = Math.min(nearest, distance);
    if (other.night.mistress.mood === 'suspects' && distance < 0.4) stood += 0.25;
    isGone = stood > 0 && distance > 3;
  }
  expect(!story.some(([what]) => what === 'caught') && stood >= 2 && isGone, `${room}: she comes hunting, looks for them, stands before it for ${stood.toFixed(1)} s, and goes`);

  // 3. Seen: she pulls them out.
  const { x, z } = roomOf(room);
  const spots = [];
  for (let sx = x[0] + 0.5; sx < x[1]; sx += 0.4) for (let sz = z[0] + 0.5; sz < z[1]; sz += 0.4) if (hers.isFree(sx, sz)) spots.push({ x: sx, z: sz });
  const watching = spots.filter((spot) => apart(spot, nook.front) > 2.2 && apart(spot, nook.front) < 4 && !isBetween(spot, nook.front, 1.45, night.walls));
  const spot = watching[Math.floor(watching.length / 2)];
  const seen = before(room, () => ({ ...spot, yaw: towards(spot, nook.front) }));
  seen.night.mistress.provoke(3); // before the first theft she is slower to be sure
  pass(seen.night, 1.4);
  const caught = pass(seen.night, 15, { hand: true }).find(([what]) => what === 'caught');
  expect(caught?.[1]?.room === room && seen.night.foundIn?.room === room, `${room}: she watched them go in from ${apart(spot, nook.front).toFixed(1)} m, and pulls them out after ${caught?.[2].toFixed(1)} s`);
}

// 4. Whole nights: from room to room, and into the hiding place of the room when she hunts and does not look, or by running only.
const SEEDS = Array.from({ length: 24 }, (_, i) => 11 + i * 17);
const [hiders, runners] = [true, false].map((canHide) => SEEDS.map((seed) => play(seed, canHide)));
const hidden = hiders.flatMap(({ hunts }) => hunts).filter(({ hid }) => hid);
const run = runners.flatMap(({ hunts }) => hunts);
console.log(`lived ${mean(hiders.map(({ seconds }) => seconds)).toFixed(0)} s with hiding, ${mean(runners.map(({ seconds }) => seconds)).toFixed(0)} s by running only, on average`);
expect(hidden.length >= SEEDS.length && caughtOf(hidden) < 0.7 * caughtOf(run), `who gets into hiding in a hunt is caught in ${percent(caughtOf(hidden))} of ${hidden.length}, who only runs in ${percent(caughtOf(run))} of ${run.length}`);
expect(hidden.some(({ isCaught }) => isCaught), 'but hiding is not always enough');

if (faults.length) process.exit(1);
console.log('One can hide from her, but not before her eyes.');
