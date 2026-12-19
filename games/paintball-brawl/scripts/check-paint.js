// npm run check-paint: proves the fight's rules without a browser.
//   1. the paint rule: the agreed example, team mates, shares that always add up, nobody joins too early
//   2. the gun: it hits what the crosshair is on, containers stop paint, team mates do not, and its pace
//   3. joining a team: after ten hits, with a safe moment afterwards
//   4. stains: each ball that bursts on the yard finds the surface it has hit
import { createArena } from '../src/arena.js';
import { FULL, createBodyPaint, paintBody } from '../src/body-paint.js';
import { findBlockers, findSurface } from '../src/collisions.js';
import { SAFE_TIME, createMatch, stepMatch } from '../src/match.js';
import { GUN, findAim, flyBall } from '../src/paint-gun.js';
import { PLAYER } from '../src/player.js';
import { createShoulderCamera, stepShoulderCamera } from '../src/shoulder-camera.js';
import { finish, report } from './report.js';

const DT = 1 / 60;
const RED = 0;
const YELLOW = 1;
const GREEN = 2;
const SHOOTER = { x: 49, z: 4.5 };
const arena = createArena();
const SETTLED = 10; // seconds: long enough for the camera to come to rest
const still = ({ yaw, pitch }) => ({ ahead: 0, aside: 0, isJumping: false, yaw, pitch, isFiring: false, aim: null });

function checkRule() {
  const paint = createBodyPaint(RED, 10);
  paintBody(paint, GREEN, 60);
  paintBody(paint, YELLOW, 40);
  const shown = [RED, GREEN, YELLOW].map((colour) => paint.shares[colour]).join(' / ');
  report('green 60, then yellow 40', paint.team === RED && shown === '20 / 40 / 40', `red / green / yellow = ${shown}, still red`);
  const second = paintBody(paint, YELLOW, 40);
  const hasNoOwn = paint.shares[RED] === 0 && paint.team === RED;
  const third = paintBody(paint, YELLOW, 40);
  report('the third yellow 40 takes the player, not the second', !second && hasNoOwn && third && paint.team === YELLOW && paint.shares[YELLOW] === FULL, `now ${paint.shares[YELLOW]} yellow`);

  const mate = createBodyPaint(RED, 10);
  paintBody(mate, GREEN, 50);
  const before = String(mate.shares);
  report('a team mate does nothing', !paintBody(mate, RED, 30) && String(mate.shares) === before, 'no damage, no healing');

  let state = 7;
  const next = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let worst = 0;
  let least = 0;
  let early = 0;
  let joined = 0;
  const body = createBodyPaint(RED, 10);
  for (let i = 0; i < 100000; i++) {
    const colour = Math.floor(next() * 3);
    const damage = 1 + next() * 40;
    const covered = body.shares[colour];
    if (paintBody(body, colour, damage)) {
      joined++;
      if (covered + damage < FULL - 0.001) early++;
    }
    worst = Math.max(worst, Math.abs(body.shares.reduce((a, b) => a + b) - FULL));
    least = Math.min(least, ...body.shares);
  }
  report('random hits', worst < 0.001 && least >= 0 && early === 0 && joined > 100, `shares always add up to ${FULL}; ${joined} joined, ${early} of them too early`);
}

/** Red at SHOOTER holds the trigger for a while with the crosshair kept on one look. targets: the other players. */
function shootAt(targets, look, seconds, { prepare = () => {}, isZooming = false } = {}) {
  const match = createMatch(arena, [{ ...SHOOTER, yaw: look.yaw }, ...targets.map((spot) => ({ ...spot, yaw: 0 }))]);
  prepare(match);
  const [shooter] = match.players;
  shooter.pitch = look.pitch;
  const camera = createShoulderCamera(shooter);
  stepShoulderCamera(camera, shooter, arena, isZooming, SETTLED);
  const events = [];
  for (let step = 0; step < Math.round(seconds / DT); step++) {
    const { position } = stepShoulderCamera(camera, shooter, arena, isZooming, DT);
    const controls = match.players.map(still);
    Object.assign(controls[0], { isFiring: true, aim: findAim(arena, match.players, shooter, position, look) });
    for (const event of stepMatch(match, controls, DT)) events.push({ ...event, time: step * DT });
  }
  return { match, events };
}

/** The look that puts the crosshair on a body's chest, found as a player does: see how far off it is, turn, again. */
function lookAt({ x, z }, isZooming = false) {
  const look = { yaw: 0, pitch: 0 };
  for (let round = 0; round < 30; round++) {
    const shooter = { ...SHOOTER, y: 0, vx: 0, vz: 0, ...look };
    const { position } = stepShoulderCamera(createShoulderCamera(shooter), shooter, arena, isZooming, SETTLED);
    const way = { x: x - position.x, y: 1 - position.y, z: z - position.z };
    look.yaw = Math.atan2(way.x, way.z);
    look.pitch = Math.atan2(way.y, Math.hypot(way.x, way.z));
  }
  return look;
}

const hitsOn = (events, id) => events.filter(({ kind, target }) => kind === 'splash' && target === id);

function checkGun() {
  const spots = [{ x: 47.5, z: 3 }, { x: 44.5, z: 8 }, { x: 49, z: 14 }, { x: 50, z: 22 }];
  for (const isZooming of [false, true]) {
    const missed = spots.filter((spot) => {
      const { events } = shootAt([spot], lookAt(spot, isZooming), 0.8, { isZooming });
      return hitsOn(events, 1).length === 0 || hitsOn(events, null).length > 0;
    });
    report(`every ball goes where the crosshair is${isZooming ? ', zoomed in' : ''}`, missed.length === 0, `${spots.length - missed.length} of ${spots.length} targets, 2 to 18 m away`);
  }

  const shots = shootAt([], { yaw: 0, pitch: 0 }, 2).events.filter(({ kind }) => kind === 'shot').length;
  report('pace of the gun', shots === Math.round(2 / GUN.interval), `${shots} shots in 2 s`);

  const hidden = { x: 36, z: 4.5 }; // behind the container
  const behind = shootAt([hidden], lookAt(hidden), 2);
  const burst = hitsOn(behind.events, null).length;
  report('a container stops paint', hitsOn(behind.events, 1).length === 0 && burst > 5, `${burst} balls burst on it`);

  const rival = { x: 49, z: 14 };
  const through = shootAt([{ x: 49, z: 9 }, rival], lookAt(rival), 1, { prepare: ({ players }) => { players[1].paint = createBodyPaint(RED, 3); } });
  report('paint flies through a team mate', hitsOn(through.events, 2).length > 0 && hitsOn(through.events, 1).length === 0, 'the rival behind is hit');
}

function checkJoining() {
  const spot = { x: 49, z: 9 };
  const { events } = shootAt([spot], lookAt(spot), 3);
  const joined = events.find(({ kind }) => kind === 'joined');
  report('a rival joins after ten hits', joined?.to === RED && hitsOn(events, 1).length === FULL / GUN.damage, `${hitsOn(events, 1).length} hits, ${joined?.time.toFixed(1)} s`);

  const safe = shootAt([spot], lookAt(spot), 3, { prepare: ({ players }) => { players[1].safe = SAFE_TIME; } });
  const stuck = safe.match.players[1].paint.shares[RED];
  const late = hitsOn(safe.events, 1).filter(({ time }) => time > SAFE_TIME - 1.5 * DT).length;
  report('no paint sticks in the safe moment', stuck > 0 && stuck === late * GUN.damage, `${late} of ${hitsOn(safe.events, 1).length} hits count`);
}

function checkStains() {
  let state = 11;
  const next = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const radius = 0.5;
  const count = { burst: 0, stained: 0, wrong: 0 };
  for (let i = 0; i < 4000; i++) {
    const from = { x: next() * 100 - 50, y: 0.5 + next() * 5, z: next() * 100 - 50 };
    if (findBlockers(arena, { ...PLAYER, ...from, y: from.y - 0.4 }).length > 0) continue;
    const yaw = next() * Math.PI * 2;
    const pitch = next() * 1.6 - 1.1;
    const direction = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
    const ball = { ...from, direction, colour: RED, flown: 0 };
    let end = null;
    while (!end) end = flyBall(ball, arena, [], DT);
    if (ball.flown >= GUN.range || ball.flown < 0.1) continue;
    count.burst++;
    const surface = findSurface(arena, end, radius);
    if (!surface) continue;
    count.stained++;
    const { normal } = surface;
    const isFacing = normal.x * direction.x + normal.y * direction.y + normal.z * direction.z < 0; // towards the shooter
    const distance = Math.hypot(surface.x - end.x, surface.y - end.y, surface.z - end.z);
    if (!isFacing || distance > radius * 1.8 || surface.radius > radius || Math.abs(Math.hypot(normal.x, normal.y, normal.z) - 1) > 1e-6) count.wrong++;
  }
  report('stains lie where the ball burst', count.stained / count.burst > 0.97 && count.wrong / count.stained < 0.01, `${count.stained} of ${count.burst} balls leave one, ${count.wrong} on a wrong side`);
}

checkRule();
checkGun();
checkJoining();
checkStains();
finish();
