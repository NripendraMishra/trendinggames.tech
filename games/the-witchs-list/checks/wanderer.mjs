// A bot that wanders through the house, so that the checks can tell how dangerous she is.
import { createNight } from '../src/night.js';
import { PASSAGES, roomAt, roomOf } from '../src/plan.js';
import { RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';

const DT = 1 / 60;
export const DEAD_ENDS = ['store', 'cellar-stairs', 'cellar', 'childs-room', 'attic-stairs', 'attic']; // who knows the house does not flee there
export const STILL = { ahead: 0, aside: 0, isRunning: false, yaw: 0, pitch: 0 };
export const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const towards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
export const mean = (numbers) => numbers.reduce((sum, one) => sum + one, 0) / numbers.length;
export const caughtOf = (hunts) => mean(hunts.map(({ isCaught }) => (isCaught ? 1 : 0)));
export const percent = (share) => `${Math.round(share * 100)}%`;

/** Goes from room to room, and into the hiding place of the room when she hunts and does not look, or only runs. */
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
/** thefts: how many of the four things are gone from the start, load: valuables that are in the bag from the start. Returns { seconds, heard (how often she went to see what she heard), hunts: [{ hid, isCaught }] }. A hunt ends when she catches the thief or gives up. */
export function play(seed, canHide, thefts = 0, load = []) {
  const night = createNight({ isUnlocked: true }, dice(seed));
  night.mistress.provoke(thefts);
  night.bag.put(load);
  const wish = wanderer(seed, canHide);
  const story = { seconds: 0, heard: 0, hunts: [] };
  let hunt = null;
  for (; story.seconds < 600 && night.phase !== 'over'; story.seconds += DT) {
    const what = night.step(DT, wish(night, story.seconds)).map(([name]) => name);
    if (what.includes('heard')) story.heard += 1;
    if (what.includes('saw') || (what.includes('felt') && !hunt)) story.hunts.push((hunt = { hid: false, isCaught: false }));
    if (!hunt) continue;
    hunt.hid ||= night.hiding.isHidden;
    hunt.isCaught = what.includes('caught');
    if (hunt.isCaught || what.includes('lost')) hunt = null;
  }
  return story;
}
