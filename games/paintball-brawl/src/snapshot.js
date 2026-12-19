// A running match as one small message, and back again: the server packs, every page unpacks into its own copy.
// Whole numbers only (centimetres, thousandths of a radian), as ten players get this twenty times a second.
import { FULL } from './body-paint.js';
import { lookDirection } from './paint-gun.js';

const LENGTH = 100;
const ANGLE = 1000;
const TIME = 60; // steps of the simulation, so a clock does not drift by rounding
const SHARE = 100;
const LONG_AGO = 1; // seconds in the air: no coyote jump any more, and Infinity cannot be sent
const FLAGS = { isGrounded: 1, isFiring: 2 };

const pack = (value, unit) => Math.round(value * unit);
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** [colour, share, colour, share, ...], only those that are on the body. */
const packShares = (shares) => shares.flatMap((share, colour) => (share > 0 ? [colour, Math.max(1, pack(share, SHARE))] : []));

function unpackShares(shares, pairs) {
  shares.fill(0);
  for (let i = 0; i < pairs.length; i += 2) shares[pairs[i]] = Math.min(FULL, pairs[i + 1] / SHARE);
}

function packPlayer(player, { ahead, aside, isFiring }, { points, taken }) {
  const { x, y, z, vx, vy, vz, yaw, pitch, isGrounded, airTime, jumpWish, reload, safe, paint } = player;
  return [
    ...[x, y, z, vx, vy, vz].map((value) => pack(value, LENGTH)), pack(wrapAngle(yaw), ANGLE), pack(pitch, ANGLE),
    (isGrounded ? FLAGS.isGrounded : 0) + (isFiring ? FLAGS.isFiring : 0), pack(ahead, 10), pack(aside, 10),
    pack(Math.min(LONG_AGO, airTime), TIME), pack(jumpWish, TIME), pack(reload, TIME), pack(safe, TIME),
    points, taken, paint.team, ...packShares(paint.shares),
  ];
}

/** Returns what its player holds: { ahead, aside, isFiring }. */
function unpackPlayer(player, score, row) {
  const [x, y, z, vx, vy, vz, yaw, pitch, flags, ahead, aside, airTime, jumpWish, reload, safe, points, taken, team, ...pairs] = row;
  Object.assign(player, {
    x: x / LENGTH, y: y / LENGTH, z: z / LENGTH, vx: vx / LENGTH, vy: vy / LENGTH, vz: vz / LENGTH, yaw: yaw / ANGLE, pitch: pitch / ANGLE,
    isGrounded: (flags & FLAGS.isGrounded) !== 0, airTime: airTime / TIME, jumpWish: jumpWish / TIME, reload: reload / TIME, safe: safe / TIME,
  });
  Object.assign(score, { points, taken });
  player.paint.team = team;
  unpackShares(player.paint.shares, pairs);
  return { ahead: ahead / 10, aside: aside / 10, isFiring: (flags & FLAGS.isFiring) !== 0 };
}

const packBall = ({ x, y, z, direction, colour, shooter, flown }) => [
  ...[x, y, z].map((value) => pack(value, LENGTH)), pack(Math.atan2(direction.x, direction.z), ANGLE), pack(Math.asin(direction.y), ANGLE), colour, shooter, pack(flown, LENGTH),
];

const unpackBall = ([x, y, z, yaw, pitch, colour, shooter, flown]) =>
  ({ x: x / LENGTH, y: y / LENGTH, z: z / LENGTH, direction: lookDirection({ yaw: yaw / ANGLE, pitch: pitch / ANGLE }), colour, shooter, flown: flown / LENGTH });

/** controls: for each seat what its player holds, so that a page can move everybody on for a moment. */
export const packMatch = ({ players, balls, medicines }, { timeLeft, scores }, controls) => [
  pack(timeLeft, TIME),
  players.map((player, i) => packPlayer(player, controls[i], scores[i])),
  balls.map(packBall),
  medicines.flatMap(({ wait }, i) => (wait > 0 ? [i, Math.max(1, pack(wait, TIME))] : [])),
];

/** Makes the page's match and round the same as the server's. Returns what each player holds. */
export function unpackMatch([timeLeft, rows, balls, waits], match, round) {
  round.timeLeft = timeLeft / TIME;
  match.balls = balls.map(unpackBall);
  for (const pack of match.medicines) pack.wait = 0;
  for (let i = 0; i < waits.length; i += 2) match.medicines[waits[i]].wait = waits[i + 1] / TIME;
  return rows.map((row, i) => unpackPlayer(match.players[i], round.scores[i], row));
}

// what happened, as [kind, ...fields]
const NOBODY = -1;
const KINDS = ['shot', 'splash', 'joined', 'healed'];
const PACKED = {
  shot: ({ player }) => [player],
  splash: ({ x, y, z, colour, shooter, target, isStuck }) => [...[x, y, z].map((value) => pack(value, LENGTH)), colour, shooter, target ?? NOBODY, isStuck ? 1 : 0],
  joined: ({ player, from, to, shooter }) => [player, from, to, shooter],
  healed: ({ player }) => [player],
};
const UNPACKED = {
  shot: ([player]) => ({ player }),
  splash: ([x, y, z, colour, shooter, target, isStuck]) =>
    ({ x: x / LENGTH, y: y / LENGTH, z: z / LENGTH, colour, shooter, target: target === NOBODY ? null : target, isStuck: isStuck === 1 }),
  joined: ([player, from, to, shooter]) => ({ player, from, to, shooter }),
  healed: ([player]) => ({ player }),
};

export const packEvent = (event) => [KINDS.indexOf(event.kind), ...PACKED[event.kind](event)];

export function unpackEvent([number, ...fields]) {
  const kind = KINDS[number];
  return { kind, ...UNPACKED[kind](fields) };
}
