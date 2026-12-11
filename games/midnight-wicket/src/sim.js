// The batting rules: one ball after another, a timing tap per ball, and what that tap does.
// Plain logic, no DOM: the game, the title demo and the headless bot tests all run this same code.
// Units: metres and seconds, world axes as in view.js (z = 0 at the batsman's stumps).
import { PITCH_LENGTH, BOUNDARY_RADIUS } from './view.js';
import { TRICKS } from './tricks.js';
import { bowlingFor } from './bowlers.js';

export const DT = 1 / 120;
const GRAVITY = 9.81;
const BALL_RADIUS = 0.036;

// one ball, start to finish
export const WAIT_TIME = 1.0; // after the last ball settles, before the bowler starts his run-up
export const RUNUP_TIME = 1.5;
export const AFTER_TIME = 2.2; // the ball's journey after the shot (or past the bat) before the next ball
export const RUNUP_START_Z = PITCH_LENGTH + 14;
export const RELEASE = { x: -0.35, y: 2.15, z: PITCH_LENGTH - 1.0 }; // right-arm over the wicket
export const CONTACT_Z = 1.6; // where bat meets ball, in front of the batsman
const BOUNCE_KEEP = 0.62; // the ball keeps this much of its fall speed off the pitch
const PITCH_GRIP = 0.9; // and this much of its forward speed

// the tap: the bat needs SWING_LEAD seconds to come down to the ball; a tap more than WINDOW out is a miss
export const SWING_LEAD = 0.1;
export const WINDOW = 0.15;

const STUMPS_HALF_WIDTH = 0.114 + 0.018; // outer stump's centre + its half width
const STUMP_HEIGHT = 0.711;

/** A fresh innings. seed makes the bowling repeatable (tests, demo). bowling = who bowls (match.js sets it per over). */
export function createInnings(seed = 1, bowling = bowlingFor(0)) {
  return {
    rng: seededRandom(seed),
    bowling,
    phase: 'wait', // wait | runup | flight | after
    t: 0, // seconds in this phase
    delivery: null,
    swingAt: null, // flight time of the bat reaching the ball (or -Infinity for a swing during the run-up)
    swingClock: null, // seconds since the tap (drives the bat animation)
    result: null, // what this ball did, once decided
    ball: null, // the ball in flight after the shot or past the bat: { x, y, z, vx, vy, vz, isDead }
    runs: 0,
    wickets: 0,
    balls: 0,
    events: [], // for the view and the sound (swing, runup, bounce, result); whoever reads them empties the list
  };
}

/** The player taps: swing at the next ball. Only one swing per ball. */
export function swing(innings) {
  const canSwing = (innings.phase === 'runup' || innings.phase === 'flight') && innings.swingClock === null;
  if (!canSwing) return;
  innings.swingClock = 0;
  innings.swingAt = innings.phase === 'runup' ? -Infinity : innings.t + SWING_LEAD;
  innings.events.push({ type: 'swing' });
}

/**
 * How this ball's swing is told to the other side: null = no swing, 'early' = a swing in the run-up, otherwise the
 * flight second the bat reaches the ball. presetSwing(innings, code) gives a replay of the same ball the same swing.
 */
export function swingCode(innings) {
  if (innings.swingAt === null) return null;
  return innings.swingAt === -Infinity ? 'early' : innings.swingAt;
}

/** Replays a swing told by swingCode: call it after every step; it puts the swing in at the step the tap came. */
export function presetSwing(innings, code) {
  if (code === null || innings.swingAt !== null) return;
  const isEarly = code === 'early';
  if (isEarly ? innings.phase !== 'runup' : innings.phase !== 'flight') return;
  innings.swingAt = isEarly ? -Infinity : code;
  innings.swingClock = 0;
}

/** Moves the innings on by DT seconds. */
export function step(innings) {
  innings.t += DT;
  if (innings.swingClock !== null) innings.swingClock += DT;
  if (innings.phase === 'wait' && innings.t >= WAIT_TIME) startRunup(innings);
  else if (innings.phase === 'runup' && innings.t >= RUNUP_TIME) enter(innings, 'flight');
  else if (innings.phase === 'flight') stepFlight(innings);
  else if (innings.phase === 'after') stepAfter(innings);
}

/** Where the delivered ball is, t seconds after release (before anyone hits it), with the bowler's trick. */
export function ballAt(delivery, t) {
  const trick = TRICKS[delivery.trick];
  const along = trick.warp(delivery.params, t, delivery.bounceT);
  const at = plainFlightAt(delivery, along);
  at.x += trick.sideways(delivery.params, along, delivery.stumpsT);
  return at;
}

/** Seconds after release that the ball reaches the bat's contact point, and the stumps (tricks included). */
export function timesOf(delivery) {
  return { contact: realTime(delivery, delivery.contactT), stumps: realTime(delivery, delivery.stumpsT), bounce: realTime(delivery, delivery.bounceT) };
}

/** How much of the ball can be seen at t (0 = gone): the vanishing trick. */
export function visibilityAt(delivery, t) {
  return TRICKS[delivery.trick].visibility(delivery.params, t, timesOf(delivery).contact);
}

/** The false ball of the twin trick at t, or null (no twin, or it has already melted away before the bat). */
export function fakeBallAt(delivery, t) {
  const clock = TRICKS[delivery.trick].fakeClock(delivery.params, t);
  if (clock === null) return null;
  const at = plainFlightAt(delivery, clock);
  if (at.z < CONTACT_Z + 1.2) return null;
  at.x += delivery.params.fakeSide;
  return at;
}

/** The flight with no trick: t seconds along a straight-forward delivery. */
function plainFlightAt(delivery, t) {
  const { speed, bounceZ, lineX, bounceT, stumpsT } = delivery;
  const after = speed * PITCH_GRIP;
  const x = RELEASE.x + (lineX - RELEASE.x) * Math.min(1, t / stumpsT);
  if (t <= bounceT) {
    return { x, y: RELEASE.y + delivery.fallSpeed * t - (GRAVITY * t * t) / 2, z: RELEASE.z - speed * t };
  }
  const u = t - bounceT;
  const upSpeed = -(delivery.fallSpeed - GRAVITY * bounceT) * BOUNCE_KEEP;
  return { x, y: Math.max(BALL_RADIUS, upSpeed * u - (GRAVITY * u * u) / 2), z: bounceZ - after * u };
}

/** The real second at which the trick's bent clock reaches the plain flight's second `along` (the clocks only
 *  ever run forward, so a halving search finds it). */
function realTime(delivery, along) {
  const warp = (t) => TRICKS[delivery.trick].warp(delivery.params, t, delivery.bounceT);
  let low = 0;
  let high = along + 3;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (warp(mid) < along) low = mid;
    else high = mid;
  }
  return high;
}

// ---------- one ball ----------

function startRunup(innings) {
  innings.delivery = makeDelivery(innings.rng, innings.bowling);
  innings.swingAt = null;
  innings.swingClock = null;
  innings.result = null;
  innings.ball = null;
  enter(innings, 'runup');
  innings.events.push({ type: 'runup' });
}

// Where the ball pitches (metres from the batsman's stumps), how often it is on the stumps, the timing window
// (× WINDOW), and which shots can be caught: below catchBelow shot quality, a catchChance share is caught.
// Solo bowls 'any'. In 2 Player the bowler picks one of the others (design Q4, option C, as in real cricket):
// full = a yorker or a half-volley: on the stumps more often, but a wide window, so a good swing goes for six;
// short = a bouncer: a narrow window, and a slightly mistimed shot can be a top edge caught; good = in between.
export const LENGTHS = {
  any: { from: 3.5, to: 8, onStumps: 0.7, window: 1, catchBelow: 0.25, catchChance: 0.4 },
  full: { from: 3.5, to: 5, onStumps: 0.75, window: 1.4, catchBelow: 0.25, catchChance: 0.3 },
  good: { from: 5, to: 6.5, onStumps: 0.7, window: 0.95, catchBelow: 0.25, catchChance: 0.4 },
  short: { from: 6.5, to: 8, onStumps: 0.55, window: 0.92, catchBelow: 0.45, catchChance: 0.5 },
};
// (values from a sweep, 2026-12-11: no length is far the best for a casual or a good batter: npm run check-duel)

function makeDelivery(random, bowling) {
  const trick = bowling.bowler.trick;
  const length = LENGTHS[bowling.length ?? 'any'];
  const params = TRICKS[trick].prepare(random, bowling.power);
  const jitter = params.paceJitter ?? 0;
  const speed = (bowling.pace + random() * 3.5) * (1 + (random() - 0.5) * 2 * jitter);
  const bounceZ = length.from + random() * (length.to - length.from);
  const roll = random();
  const legSideUpTo = length.onStumps + (1 - length.onStumps) / 2;
  // most balls are on the stumps (a miss there is bowled); the rest go down the leg side or wide of off
  const lineX = roll < length.onStumps ? -0.1 + random() * 0.22 : roll < legSideUpTo ? -0.45 + random() * 0.2 : 0.25 + random() * 0.35;
  // fall speed at release so that the ball lands at bounceZ
  const bounceT = (RELEASE.z - bounceZ) / speed;
  const fallSpeed = (GRAVITY * bounceT * bounceT / 2 - RELEASE.y) / bounceT;
  const after = speed * PITCH_GRIP;
  return {
    speed, bounceZ, lineX, fallSpeed, trick, params, bounceT,
    window: WINDOW * length.window, catchBelow: length.catchBelow, catchChance: length.catchChance,
    contactT: bounceT + (bounceZ - CONTACT_Z) / after,
    stumpsT: bounceT + bounceZ / after,
  };
}

function stepFlight(innings) {
  const times = timesOf(innings.delivery);
  if (innings.t >= times.bounce && innings.t - DT < times.bounce) innings.events.push({ type: 'bounce' });
  const reachedBat = innings.swingAt !== null && innings.swingAt !== -Infinity && innings.t >= innings.swingAt;
  if (reachedBat && Math.abs(innings.swingAt - times.contact) <= innings.delivery.window) {
    hit(innings, innings.swingAt - times.contact);
    return;
  }
  if (innings.t >= times.stumps) passBat(innings);
}

/** The bat meets the ball. offset = seconds early (< 0) or late (> 0) against a perfect swing. */
function hit(innings, offset) {
  const { window } = innings.delivery;
  const quality = 1 - Math.abs(offset) / window;
  const kind = shotKind(quality, innings.rng, innings.delivery);
  const from = ballAt(innings.delivery, innings.t);
  // early = pulled round to the leg side (screen left), late = steered to the off side (screen right)
  const angle = kind === 'caught' || kind === 'edge' ? Math.PI * (0.85 + innings.rng() * 0.25) * Math.sign(offset || 1) : (offset / window) * 1.15;
  innings.ball = { ...from, ...launch(kind, angle), isDead: false };
  decide(innings, kind);
}

function shotKind(quality, random, { catchBelow, catchChance }) {
  if (quality >= 0.86) return 'six';
  if (quality >= 0.66) return 'four';
  const kind = quality >= 0.45 ? 'two' : quality >= 0.25 ? 'one' : 'edge';
  return quality < catchBelow && random() < catchChance ? 'caught' : kind;
}

/** Start velocity for each kind of shot, so the ball's journey matches what was decided. */
function launch(kind, angle) {
  const along = (speed, elevation) => ({
    vx: Math.sin(angle) * Math.cos(elevation) * speed,
    vy: Math.sin(elevation) * speed,
    vz: Math.cos(angle) * Math.cos(elevation) * speed,
  });
  const loft = (35 * Math.PI) / 180;
  if (kind === 'six') return along(Math.sqrt(((BOUNDARY_RADIUS + 14) * GRAVITY) / Math.sin(2 * loft)), loft);
  if (kind === 'four') return along(31, 0.06);
  if (kind === 'two') return along(22, 0.05);
  if (kind === 'one') return along(15, 0.05);
  if (kind === 'caught') return along(9, 1.1); // a top edge looping up behind, into the keeper's gloves
  return along(5, 0.1); // an inside edge that dribbles away
}

const RUNS = { six: 6, four: 4, two: 2, one: 1, edge: 0, caught: 0, dot: 0, bowled: 0 };
const OUT = new Set(['caught', 'bowled']);

/** The ball went past the bat (no swing, a swing at the wrong moment, or a swing too early in the run-up). */
function passBat(innings) {
  const at = ballAt(innings.delivery, innings.t);
  const isOnStumps = Math.abs(at.x) <= STUMPS_HALF_WIDTH + BALL_RADIUS && at.y <= STUMP_HEIGHT + BALL_RADIUS;
  const kind = isOnStumps ? 'bowled' : 'dot';
  const prev = ballAt(innings.delivery, innings.t - DT);
  // bowled: the ball stops in the stumps; otherwise it carries on to the keeper behind
  innings.ball = isOnStumps
    ? { ...at, vx: 0, vy: 0, vz: 0, isDead: true }
    : { ...at, vx: (at.x - prev.x) / DT, vy: 0.5, vz: (at.z - prev.z) / DT, isDead: false };
  decide(innings, kind);
}

function decide(innings, kind) {
  const runs = RUNS[kind];
  const isOut = OUT.has(kind);
  innings.result = { kind, runs, isOut };
  innings.runs += runs;
  innings.balls += 1;
  if (isOut) innings.wickets += 1;
  innings.events.push({ type: 'result', kind, runs, isOut });
  enter(innings, 'after');
}

function stepAfter(innings) {
  moveBall(innings.ball);
  if (innings.t >= AFTER_TIME) enter(innings, 'wait');
}

/** The ball after the shot: flies, bounces, rolls, and stops at the boundary or in a fielder's reach. */
function moveBall(ball) {
  if (!ball || ball.isDead) return;
  ball.vy -= GRAVITY * DT;
  ball.x += ball.vx * DT;
  ball.y += ball.vy * DT;
  ball.z += ball.vz * DT;
  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) > 2 ? -ball.vy * 0.35 : 0;
    // rolling on the outfield slows the ball
    const speed = Math.hypot(ball.vx, ball.vz);
    const slowed = Math.max(0, speed - 4 * DT);
    const k = speed > 0 ? slowed / speed : 0;
    ball.vx *= k;
    ball.vz *= k;
  }
  if (Math.hypot(ball.x, ball.z - PITCH_LENGTH / 2) > BOUNDARY_RADIUS + 25) ball.isDead = true;
}

function enter(innings, phase) {
  innings.phase = phase;
  innings.t = 0;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
