// Hiding: every place can be reached and left, she does not find who hid unseen, and pulls out whom she saw go in.
import { createNight } from '../src/night.js';
import { HER_RADIUS } from '../src/mistress.js';
import { PASSAGES, ROOMS, roomAt, roomOf, START } from '../src/plan.js';
import { isBetween, middleOf } from '../src/solids.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';

const DT = 1 / 60;
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const DEAD_ENDS = ['store', 'cellar-stairs', 'cellar', 'childs-room', 'attic-stairs', 'attic']; // who knows the house does not flee there
const STILL = { ahead: 0, aside: 0, isRunning: false, yaw: 0, pitch: 0 };
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const towards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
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
  pass(seen.night, 1.4);
  const caught = pass(seen.night, 15, { hand: true }).find(([what]) => what === 'caught');
  expect(caught?.[1]?.room === room && seen.night.foundIn?.room === room, `${room}: she watched them go in from ${apart(spot, nook.front).toFixed(1)} m, and pulls them out after ${caught?.[2].toFixed(1)} s`);
}

// 4. Whole nights: from room to room, and into the hiding place of the room when she hunts and does not look, or by running only.
function wanderer(seed, canHide) {
  const random = dice(seed * 3 + 1);
  let [ways, way, goal, thinks, inside] = [null, [], null, 0, 0];
  return (night, t) => {
    const { thief, doors, candle, mistress, hiding } = night;
    ways ??= createWays(night.walls, RADIUS + 0.06);
    const controls = { ...STILL, yaw: thief.yaw, hand: false, candle: false };
    const isHunted = mistress.mood === 'hunts' || mistress.mood === 'startled';
    const isNear = !night.isApart || apart(mistress, thief) < 3.5;
    if (hiding.nook) {
      inside = isNear || isHunted ? 0 : inside + DT;
      controls.hand = inside > 4;
      goal = null;
      return controls;
    }
    inside = 0;
    const room = roomAt(thief.x, thief.z, night.room);
    if ((isHunted ? candle.isLit : candle.state === 'out' && candle.matches > 0 && !isNear) && apart(mistress, thief) > 2) controls.candle = true;
    const nook = canHide && isHunted && night.isApart && night.nooks.find((one) => one.room === room.id && apart(one.front, thief) < 6);
    if (nook) goal = { ...nook.front, nook };
    else if (!goal || goal.nook || apart(goal, thief) < 0.4 || (isHunted && t > thinks)) {
      const exits = PASSAGES.filter(({ rooms }) => rooms.includes(room.id) && (!isHunted || DEAD_ENDS.includes(room.id) || !rooms.some((id) => DEAD_ENDS.includes(id)))).sort((a, b) => apart(b, mistress) - apart(a, mistress));
      const away = exits[isHunted ? 0 : Math.floor(random() * exits.length)];
      const next = roomOf(away.rooms.find((id) => id !== room.id));
      do goal = { x: next.x[0] + random() * (next.x[1] - next.x[0]), z: next.z[0] + random() * (next.z[1] - next.z[0]) }; while (!ways.isFree(goal.x, goal.z));
      thinks = t + 4;
      way = [];
    }
    if (goal.nook && night.nook === goal.nook) return { ...controls, hand: true };
    if (goal.nook && apart(goal, thief) < 0.3) return { ...controls, yaw: towards(thief, goal.nook) };
    if (!way.length || Math.floor(t / 0.5) !== Math.floor((t - DT) / 0.5)) way = ways.to(thief, goal, doors.filter((door) => door.isToOpen && !door.isMoving).map((door) => door.leaf()));
    while (way.length > 1 && apart(way[0], thief) < 0.15) way.shift();
    if (!way.length) { goal = null; return controls; }
    const hand = night.reach && !night.reach.isToOpen && apart(night.reach.plan, thief) < 1.1;
    return { ...controls, yaw: towards(thief, way[0]), ahead: 1, isRunning: isHunted, hand };
  };
}
/** Returns { seconds, hunts: [{ hid, isCaught }] }. A hunt ends when she catches the thief or gives up. */
function play(seed, canHide) {
  const night = createNight({ isUnlocked: true }, dice(seed));
  const wish = wanderer(seed, canHide);
  const story = { seconds: 0, hunts: [] };
  let hunt = null;
  for (; story.seconds < 600 && night.phase !== 'over'; story.seconds += DT) {
    const what = night.step(DT, wish(night, story.seconds)).map(([name]) => name);
    if (what.includes('saw')) story.hunts.push((hunt = { hid: false, isCaught: false }));
    if (!hunt) continue;
    hunt.hid ||= night.hiding.isHidden;
    hunt.isCaught = what.includes('caught');
    if (hunt.isCaught || what.includes('lost')) hunt = null;
  }
  return story;
}
const SEEDS = Array.from({ length: 24 }, (_, i) => 11 + i * 17);
const mean = (numbers) => numbers.reduce((sum, one) => sum + one, 0) / numbers.length;
const [hiders, runners] = [true, false].map((canHide) => SEEDS.map((seed) => play(seed, canHide)));
const caughtOf = (hunts) => mean(hunts.map(({ isCaught }) => (isCaught ? 1 : 0)));
const percent = (share) => `${Math.round(share * 100)}%`;
const hidden = hiders.flatMap(({ hunts }) => hunts).filter(({ hid }) => hid);
const run = runners.flatMap(({ hunts }) => hunts);
console.log(`lived ${mean(hiders.map(({ seconds }) => seconds)).toFixed(0)} s with hiding, ${mean(runners.map(({ seconds }) => seconds)).toFixed(0)} s by running only, on average`);
expect(hidden.length >= SEEDS.length && caughtOf(hidden) < 0.7 * caughtOf(run), `who gets into hiding in a hunt is caught in ${percent(caughtOf(hidden))} of ${hidden.length}, who only runs in ${percent(caughtOf(run))} of ${run.length}`);
expect(hidden.some(({ isCaught }) => isCaught), 'but hiding is not always enough');

if (faults.length) process.exit(1);
console.log('One can hide from her, but not before her eyes.');
