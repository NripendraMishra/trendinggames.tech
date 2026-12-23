// What happens after a ball leaves the bat: who gets to it, a catch, a stop and a throw, the rope, and the runs that are safe.
// No drawing here. Seconds count from the moment the ball comes off the bat.
import { flight, groundShot } from './ball-path.js';
import { BALL_RADIUS, BOARDS, BOUNDARY, FAR_CREASE, FAR_STUMPS, MIDDLE, NEAR_STUMPS } from './field.js';
import { BOWLER, KEEPER } from './fields.js';

const STEP = 0.02;
const LONGEST = 14; // seconds a play is looked at
const REACTS = 0.32;
const SPEED = 6; // metres a second a fielder runs
const GETS_GOING = 0.3; // seconds it costs him to come up to speed
const REACH = 0.75; // metres from his middle
const HIGHEST = 2.3; // that he can catch
const HANDIEST = 1.4;
const TAKES_TO_THROW = 0.6; // seconds from the ball in his hand to the throw (as the Pick move in art/fielding.py)
const THROW_SPEED = 22;
const PICKS_UP_DROP = 1.1;
const RUN_STARTS = 0.3;
export const RUN_TIME = 2.55; // seconds for one run
const MARGIN = 0.25; // a run is only taken if it is done this long before the ball is back
const MOST_RUNS = 3;

const fromMiddle = ({ x, z }) => Math.hypot(x, z - MIDDLE);
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Metres a fielder has run so many seconds after he set off. */
const ran = (seconds) => (seconds <= 0 ? 0 : SPEED * (seconds - GETS_GOING * (1 - Math.exp(-seconds / GETS_GOING))));

/** Where a fielder with this errand { from, to, starts } is, and how fast he runs. */
export function placeOf({ from, to, starts }, t) {
  const far = apart(from, to);
  const done = Math.min(far, ran(t - starts));
  const share = far ? done / far : 1;
  return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, isRunning: done > 0 && done < far, speed: done < far && t > starts ? SPEED * (1 - Math.exp(-(t - starts) / GETS_GOING)) : 0 };
}

/** The second it goes over the rope, or null. */
function crossing(path) {
  for (let t = 0; t < LONGEST; t += STEP) if (fromMiddle(path.at(t)) >= BOUNDARY - 0.1) return t;
  return null;
}

/** Who takes the ball, where and when: the best catch if there is one, else the first who gets to it on the ground. */
function whoTakes({ path, landsAt, men, until }) {
  let best = null;
  for (let t = STEP; t < Math.min(landsAt, until); t += STEP) {
    const place = path.at(t);
    if (place.y > HIGHEST || fromMiddle(place) > BOUNDARY - 0.7) continue;
    men.forEach((man, index) => {
      const spare = ran(t - man.starts) + REACH - apart(man, place);
      if (spare < 0) return;
      const cost = Math.abs(place.y - HANDIEST) + Math.max(0, 2 - spare) * 0.4;
      if (!best || cost < best.cost) best = { cost, index, at: t, place, spare };
    });
  }
  if (best) return { ...best, isCatch: true };
  for (let t = landsAt; t < until; t += STEP) {
    const place = path.at(t);
    if (place.y > HANDIEST) continue;
    const index = men.findIndex((man) => ran(t - man.starts) + REACH >= apart(man, place));
    if (index >= 0) return { index, at: t, place, isCatch: false };
  }
  return null;
}

/** How many runs are safe before the ball is back at the wicket at this second. */
const safeRuns = (backAt) => Math.max(0, Math.min(MOST_RUNS, Math.floor((backAt - MARGIN - RUN_STARTS) / RUN_TIME)));

/** hit: { at: seconds after the release, path }; fielders: from fieldersFor. canRun: false for a ball he did not hit: no runs then, and no catch.
 *  Returns { kind: 'caught' | 'four' | 'six' | 'runs', runs, by, take, drop, throws, errands, ballAt, runsAt, endsAt }. */
export function playField({ hit, fielders, random, canRun = true }) {
  const { path } = hit;
  const landsAt = path.landsAt ?? 0;
  const men = fielders.map((man) => ({ ...man, starts: Math.max(REACTS, man.free - hit.at + 0.1) }));
  const errands = men.map((man) => ({ from: man, to: man, starts: man.starts }));
  const [holds, way] = [random(), random()]; // always both, so that the same seed gives the same play everywhere
  const crossesAt = crossing(path);
  const take = whoTakes({ path, landsAt, men, until: crossesAt ?? LONGEST });

  /** He goes to the ball so that it ends in his hands, half a metre before him. */
  function send(index, place, short = 0.45) {
    const man = men[index];
    const far = apart(man, place);
    const share = far > short ? (far - short) / far : 0;
    errands[index] = { from: man, to: { x: man.x + (place.x - man.x) * share, z: man.z + (place.z - man.z) * share }, starts: man.starts };
  }
  function backUp(place, by) { // the nearest two others come too, the keeper and the bowler go to their stumps
    men.map((man, index) => ({ index, far: apart(man, place) })).filter(({ index }) => index !== by && index < KEEPER).sort((a, b) => a.far - b.far).slice(0, 2)
      .forEach(({ index }) => send(index, place, 5));
    if (by !== KEEPER && canRun) errands[KEEPER].to = { x: 0.75, z: NEAR_STUMPS - 0.7 };
    if (by !== BOWLER && canRun) errands[BOWLER].to = { x: -0.75, z: FAR_STUMPS + 0.7 };
  }

  if (!take) { // over the rope, or a ball nobody gets to
    const at = crossesAt ?? LONGEST;
    const place = path.at(at);
    const isSix = crossesAt !== null && at < landsAt;
    backUp(place, null);
    let stopsAt = at; // the boards stop it, or the crowd
    while (fromMiddle(path.at(stopsAt)) < (isSix ? 80 : BOARDS - 0.4) && stopsAt < at + 3) stopsAt += STEP;
    return {
      kind: isSix ? 'six' : 'four', runs: canRun ? (isSix ? 6 : 4) : 0, by: null, take: null, drop: null, throws: null, errands,
      ballAt: (t) => path.at(Math.min(t, stopsAt)), runsAt: (t) => runsAt(Math.min(t, at), MOST_RUNS), decidedAt: at, endsAt: at + 1.6,
    };
  }

  const { index: by, isCatch, spare = 0 } = take;
  send(by, take.place);
  backUp(take.place, by);
  const isHeld = isCatch && canRun && holds < Math.min(0.97, 0.66 + spare * 0.16);
  if (isHeld) {
    return {
      kind: 'caught', runs: 0, by, take, drop: null, throws: null, errands,
      ballAt: (t) => (t < take.at ? path.at(t) : take.place), runsAt: (t) => runsAt(Math.min(t, take.at + 0.2), MOST_RUNS), decidedAt: take.at, endsAt: take.at + 2,
    };
  }
  const drop = isCatch && canRun ? { at: take.at, path: groundShot({ from: take.place, angle: way * 360, speed: 1.6, slowing: 1.4 }) } : null;
  const picked = drop ? { ...take, at: take.at + PICKS_UP_DROP, place: { ...drop.path.at(PICKS_UP_DROP), y: BALL_RADIUS } } : take;
  // he throws to the nearer wicket
  const ends = [{ x: 0, y: 0.8, z: NEAR_STUMPS - 0.3 }, { x: 0, y: 0.8, z: FAR_STUMPS + 0.3 }];
  const to = ends.sort((a, b) => apart(picked.place, a) - apart(picked.place, b))[0];
  const far = apart(picked.place, to);
  const leavesAt = picked.at + TAKES_TO_THROW;
  const takesThrow = far / THROW_SPEED + 0.12;
  const runs = canRun ? safeRuns(leavesAt + takesThrow) : 0;
  const isThrown = canRun && far > 4;
  const from = { x: picked.place.x, y: 1.8, z: picked.place.z };
  const throwPath = isThrown ? flight(from, to, takesThrow) : null;
  const throws = isThrown ? { at: leavesAt, lands: leavesAt + takesThrow, to } : null;
  const runsDone = runs ? RUN_STARTS + runs * RUN_TIME : 0;
  return {
    kind: 'runs', runs, by, take: picked, drop, throws, errands,
    ballAt(t) {
      if (throws && t >= throws.at) return throwPath.at(Math.min(t, throws.lands) - throws.at);
      if (t >= picked.at) return picked.place;
      return drop && t >= drop.at ? drop.path.at(t - drop.at) : path.at(t);
    },
    runsAt: (t) => runsAt(t, runs), decidedAt: picked.at, endsAt: Math.max(throws?.lands ?? picked.at + 0.5, runsDone) + 0.5,
  };
}

/** How many runs the two have run at second t, as 1.4 for one and a bit. */
const runsAt = (t, most) => Math.min(most, Math.max(0, (t - RUN_STARTS) / RUN_TIME));

/** How far down the pitch the batter who hit it is, between his crease and the other one. */
export function batterAt(runs) {
  const u = runs % 2;
  return (u < 1 ? u : 2 - u) * FAR_CREASE;
}
