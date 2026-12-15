// npm run check-run
// Checks the game's logic headless (only src's plain-logic modules: no Three.js, no DOM):
//  1. rules: the blocked road and its galis, the bridge's broken railing, damage and the dead engine, her catch,
//     the battery, the stalls and the run's states, each PASS or FAIL;
//  2. bots: a driver steered along the whole course (through the right gali at each block, braking for the galis'
//     corners, tapping the starter 1.5 s after a stall), like a player would, against her and the animals:
//     - a clean driver (dodges every animal: they are left out), lights on and lights off, must WIN;
//     - by day (with the animals), must WIN;
//     - a careless driver (lets every animal hit the car) and one that takes the wrong gali must LOSE;
//     - a retry from the start of each level (Enter on the lost screen), night and day, must WIN;
//     and no bot may fall off the bridge.
// Exits with 1 if anything fails.
import { createCourse, poseAt, locate, roadWidthAt, levelIndexAt } from '../src/course.js';
import { createLayout, bridgeBreaks } from '../src/layout.js';
import { createDetours, isInDetour } from '../src/detours.js';
import { createColliders, pushOutOfProps, surfaceUnder } from '../src/collisions.js';
import { createCar, stepCar, applyHit, takeKnock, isEngineDead, CAR } from '../src/car.js';
import { createChaser, stepChaser, CHASE } from '../src/chase.js';
import { createAnimals, stepAnimals } from '../src/animals.js';
import { createBattery, stepBattery, hasCharge, BATTERY } from '../src/battery.js';
import { createStalls, stepStalls, STALL } from '../src/stall.js';
import { createRun, beginRun, stepRun, rememberLevelStart, RUN } from '../src/run.js';

const DT = 1 / 60;
const START_DISTANCE = 8; // as in main.js
const OFF_DECK = 0.4; // as in main.js: past the bridge's edge by this, the car goes over
const STARTER_DELAY = 1.5; // seconds a player takes to tap the starter three times
const BOT_TIME_LIMIT = 600; // seconds

const course = createCourse();
const layout = createLayout(course);
const world = createColliders(layout);
const { detours } = createDetours(course);
const t0 = Date.now();
let failures = 0;

function report(name, isPassed, detail = '') {
  if (!isPassed) failures++;
  console.log(`${isPassed ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

const levelIndexOf = (id) => course.levels.findIndex((level) => level.id === id);
const isOffBridge = (on) => course.levels[levelIndexAt(course, on.s)].id === 'pul' && Math.abs(on.lateral) > roadWidthAt(course, on.s) / 2 + OFF_DECK;

// ---------- 1. rules ----------

console.log('--- rules ---');
checkDetours();
checkBridge();
checkDamage();
checkCatch();
checkBattery();
checkStalls();
checkRunStates();

// the far road past each block is reached only through the right gali, nothing gets round the edge lines, and a
// car driven straight at the block hits it
function checkDetours() {
  for (const detour of detours) {
    const name = `${detour.levelId} block at ${detour.from.toFixed(0)}`;
    const open = floodFill(detour, null);
    const throughExit = [detour.exit[0] - 1, detour.exit[1] + 1];
    const shut = floodFill(detour, throughExit);
    report(`${name}: far road reachable through the right gali, and only through it`, open.reachesFarRoad && !shut.reachesFarRoad);
    report(`${name}: nothing gets past the edge lines`, !open.escapes);
    const straight = drive([[detour.from - 30, 0], [detour.to + 30, 0]], detour.from - 30, () => false);
    report(`${name}: the road is shut`, straight.hits > 0);
    const through = drive(galiPath(detour, false), detour.from - 30, (s) => s > detour.from - 12 && s < detour.to);
    report(`${name}: a careful bot drives the right gali`, through.isDone && through.damage === 0, `damage ${through.damage.toFixed(0)}`);
  }
}

// flood fill in (s, lateral) round a block, at the car's size; shutS: a stretch of the right gali to wall off
function floodFill(detour, shutS) {
  const step = 0.5;
  const fromS = detour.from - 25, toS = detour.to + 25, reach = 45;
  const columns = Math.round((2 * reach) / step) + 1, rows = Math.round((toS - fromS) / step) + 1;
  const seen = new Uint8Array(columns * rows);
  const isFree = (row, column) => {
    const s = fromS + row * step, lateral = -reach + column * step;
    const isShut = shutS && detour.throughSide * lateral > 0 && s > shutS[0] && s < shutS[1] && Math.abs(lateral) < 30;
    const pose = poseAt(course, s, lateral);
    return !isShut && !overlapsProp(pose.x, pose.z, 0.85);
  };
  const start = [Math.round(5 / step), Math.round(reach / step)];
  const queue = [start];
  seen[start[0] * columns + start[1]] = 1;
  let reachesFarRoad = false, escapes = false;
  while (queue.length) {
    const [row, column] = queue.pop();
    const s = fromS + row * step, lateral = -reach + column * step;
    if (s > detour.to + 15 && Math.abs(lateral) < 1) reachesFarRoad = true;
    if (Math.abs(lateral) > 34 && s > detour.from && s < detour.to) escapes = true;
    for (const [dRow, dColumn] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nextRow = row + dRow, nextColumn = column + dColumn;
      if (nextRow < 0 || nextColumn < 0 || nextRow >= rows || nextColumn >= columns || seen[nextRow * columns + nextColumn]) continue;
      seen[nextRow * columns + nextColumn] = 1;
      if (isFree(nextRow, nextColumn)) queue.push([nextRow, nextColumn]);
    }
  }
  return { reachesFarRoad, escapes };
}

function overlapsProp(x, z, radius) {
  const cellX = Math.floor(x / 10), cellZ = Math.floor(z / 10);
  for (let a = cellX - 1; a <= cellX + 1; a++) for (let b = cellZ - 1; b <= cellZ + 1; b++) {
    for (const box of world.cells.get(`${a},${b}`) ?? []) {
      const dx = x - box.x, dz = z - box.z;
      const localX = box.cos * dx - box.sin * dz, localZ = box.sin * dx + box.cos * dz;
      const nearX = Math.max(-box.halfX, Math.min(box.halfX, localX)), nearZ = Math.max(-box.halfZ, Math.min(box.halfZ, localZ));
      if (Math.hypot(localX - nearX, localZ - nearZ) < radius) return true;
    }
  }
  return false;
}

// a car steered along path ([s, lateral] points) from fromS; isBrakingAt(s): brake there. Returns { isDone, hits, damage }.
function drive(path, fromS, isBrakingAt) {
  const route = densePath(path);
  const start = poseAt(course, fromS, 0);
  const car = createCar(start.x, start.z);
  car.heading = start.heading;
  let on = locate(course, car.x, car.z, Math.floor(fromS)), index = 0, hits = 0;
  for (let i = 0; i < 60 * 60 && index < route.length - 8; i++) {
    index = nearestAhead(route, index, car, 40);
    stepCar(car, { steer: steerTo(car, route[Math.min(route.length - 1, index + 6)]), isBraking: isBrakingAt(on.s) }, DT, { isOffRoad: Math.abs(on.lateral) > roadWidthAt(course, on.s) / 2 });
    const normal = pushOutOfProps(world, car);
    on = locate(course, car.x, car.z, on.index);
    if (normal && applyHit(car, normal) > 0) hits++;
  }
  return { isDone: index >= route.length - 8, hits, damage: car.damage };
}

// at most 3-4 broken stretches of 4-8 m; the car goes over only through them, and can through each
function checkBridge() {
  const breaks = bridgeBreaks(course);
  const pul = levelIndexOf('pul');
  const list = breaks.map((stretch) => `${stretch.side > 0 ? 'left' : 'right'} ${stretch.from.toFixed(0)}-${stretch.to.toFixed(0)}`).join(', ');
  report('bridge: 3-4 broken stretches of 4-8 m', [3, 4].includes(breaks.length) && breaks.every((stretch) => stretch.to - stretch.from >= 4 && stretch.to - stretch.from <= 8), list);
  const wrongFalls = [], fallenThrough = new Set();
  for (let s = course.levelStarts[pul] + 5; s < course.levelStarts[pul + 1] - 20; s += 2) {
    for (const side of [1, -1]) {
      const fallS = swerveOff(s, side);
      if (fallS === null) continue;
      const stretch = breaks.find((other) => other.side === side && fallS > other.from - 3 && fallS < other.to + 3);
      if (stretch) fallenThrough.add(stretch);
      else wrongFalls.push(fallS.toFixed(0));
    }
  }
  report('bridge: no fall where the railing is whole', wrongFalls.length === 0, wrongFalls.join(' '));
  report('bridge: every broken stretch can be gone through', fallenThrough.size === breaks.length, `${fallenThrough.size}/${breaks.length}`);
}

// from the centre at s, steer hard to a side for 2.5 s: the s where the car went over, or null
function swerveOff(s, side) {
  const start = poseAt(course, s, 0);
  const car = createCar(start.x, start.z);
  car.heading = start.heading;
  let on = locate(course, car.x, car.z, Math.round(s));
  for (let i = 0; i < 150; i++) {
    stepCar(car, { steer: side }, DT, { isOffRoad: false });
    const normal = pushOutOfProps(world, car);
    if (normal) applyHit(car, normal);
    on = locate(course, car.x, car.z, on.index);
    if (isOffBridge(on)) return on.s;
  }
  return null;
}

function checkDamage() {
  const topSpeed = (damage) => {
    const car = createCar(0, 0);
    car.damage = damage;
    for (let i = 0; i < 600; i++) stepCar(car, { steer: 0 }, DT, { isOffRoad: false });
    return car.speed;
  };
  const slowest = CAR.cruiseSpeed * (1 - CAR.damageSlowdown);
  report('damage: slows the car, up to 40% at 100', topSpeed(0) === CAR.cruiseSpeed && Math.abs(topSpeed(CAR.maxDamage - 0.001) - slowest) < 0.01, `${topSpeed(0).toFixed(1)} -> ${topSpeed(99.999).toFixed(1)} m/s`);
  const car = createCar(0, 0);
  car.damage = CAR.maxDamage;
  for (let i = 0; i < 300; i++) stepCar(car, { steer: 0, isBoosting: true }, DT, { isOffRoad: false });
  for (let i = 0; i < 120; i++) stepCar(car, { steer: 0, isReversing: true }, DT, { isOffRoad: false });
  report('damage: at 100 the engine dies, the car stops, and R does nothing', isEngineDead(car) && car.speed === 0);
}

function checkCatch() {
  const still = createChaser(100);
  for (let i = 0; i < 60 * 30 && !still.isCaught; i++) stepChaser(still, course, { s: 100, lateral: 0, speed: 0 }, DT);
  report('catch: 1 m behind the rear bumper', still.isCaught && Math.abs(100 - still.s - CHASE.catchGap) < 1e-9, `gap ${(100 - still.s).toFixed(2)} m`);
  const reversing = createChaser(100);
  reversing.s = 95;
  let s = 100;
  for (let i = 0; i < 180; i++) {
    s -= CAR.reverseSpeed * DT;
    stepChaser(reversing, course, { s, lateral: 0, speed: -CAR.reverseSpeed }, DT);
  }
  report('catch: never while reversing', !reversing.isCaught);
  let graceSeconds = 0;
  while (!reversing.isCaught && graceSeconds < 5) {
    stepChaser(reversing, course, { s, lateral: 0, speed: 0 }, DT);
    graceSeconds += DT;
  }
  report('catch: not for 1.5 s after R is let go', Math.abs(graceSeconds - CHASE.reverseGrace) < 0.05, `${graceSeconds.toFixed(2)} s`);
}

function checkBattery() {
  const secondsToEmpty = (isBoosting) => {
    const battery = createBattery(course);
    let seconds = 0;
    while (hasCharge(battery)) {
      stepBattery(battery, { x: 1e6, z: 1e6 }, { isLit: true, isBoosting }, DT);
      seconds += DT;
    }
    return seconds;
  };
  report('battery: empty in 120 s with the lights on, 60 s with a boost', Math.abs(secondsToEmpty(false) - 120) < 0.1 && Math.abs(secondsToEmpty(true) - 60) < 0.1);
  const unlit = createBattery(course);
  for (let i = 0; i < 6000; i++) stepBattery(unlit, { x: 1e6, z: 1e6 }, { isLit: false, isBoosting: true }, DT);
  report('battery: no drain with the lights off', unlit.charge === 1);
  const battery = createBattery(course);
  const gaps = battery.pickups.slice(1).map((pickup, i) => pickup.s - battery.pickups[i].s);
  const isClearOfGalis = battery.pickups.every((pickup) => !isInDetour(detours, pickup.s));
  report('battery: a spare every ~350 m, none in a gali', isClearOfGalis && gaps.every((gap) => gap > 300 && gap < 420), `${battery.pickups.length} spares`);
  battery.charge = 0;
  const first = battery.pickups[0];
  stepBattery(battery, first, { isLit: false }, DT);
  battery.charge = 0.9;
  stepBattery(battery, battery.pickups[1], { isLit: false }, DT);
  report('battery: a spare gives +30%, never past full, once', first.isTaken && battery.charge === 1 && stepBattery(battery, first, { isLit: false }, DT) === null);
}

function checkStalls() {
  const stalls = createStalls(course, 0);
  const shamshaan = levelIndexOf('shamshaan');
  const isPlaced = stalls.points.every((s, i) => levelIndexAt(course, s) === shamshaan && (i === 0 || s - stalls.points[i - 1] >= STALL.apart));
  report('stalls: 2-3 in the shamshaan, apart', STALL.counts.includes(stalls.points.length) && isPlaced, stalls.points.map((s) => s.toFixed(0)).join(' '));
  const happened = [stepStalls(stalls, stalls.points[0], 0), stepStalls(stalls, stalls.points[0], 1), stepStalls(stalls, stalls.points[0], 1), stepStalls(stalls, stalls.points[0], 1)];
  report('stalls: three taps of the starter bring the engine back', happened.join() === 'stall,tap,tap,start' && !stalls.isStalled);
}

function checkRunStates() {
  const run = createRun(false);
  const isStartWaiting = stepRun(run, DT, { isCaught: true }) === null && run.state === 'start';
  beginRun(run);
  for (let i = 0; i < 120; i++) stepRun(run, DT, {});
  report('run: waits on the start screen, then the clock runs', isStartWaiting && Math.abs(run.time - 2) < 1e-6);
  report('run: caught -> lost', stepRun(run, DT, { isCaught: true }) === 'lost' && run.reason === 'caught');
  const falling = createRun(false);
  beginRun(falling);
  stepRun(falling, DT, { isOffBridge: true });
  let seconds = 0, end = null;
  while (!end) {
    end = stepRun(falling, DT, { isCaught: true });
    seconds += DT;
  }
  report('run: over the edge -> falling -> lost after ~1 s', end === 'lost' && falling.reason === 'fell' && Math.abs(seconds - RUN.fallSeconds) < 0.02);
  const winning = createRun(true);
  beginRun(winning);
  rememberLevelStart(winning, 2, 30, 0.7);
  rememberLevelStart(winning, 2, 50, 0.2);
  report('run: a level start is kept from the first entry', winning.levelStarts[2].damage === 30);
  report('run: at the end -> won', stepRun(winning, DT, { isAtEnd: true }) === 'won');
}

// ---------- 2. bots ----------

console.log('\n--- bots ---');
const BOTS = [
  { name: 'night, clean, lights on', mustWin: true, isDay: false, isLightOn: true, isDodgingAnimals: true },
  { name: 'night, clean, lights off', mustWin: true, isDay: false, isLightOn: false, isDodgingAnimals: true },
  { name: 'day', mustWin: true, isDay: true, isLightOn: false, isDodgingAnimals: false },
  { name: 'night, careless (every animal hits)', mustWin: false, isDay: false, isLightOn: true, isDodgingAnimals: false },
  { name: 'night, wrong gali in the basti', mustWin: false, isDay: false, isLightOn: true, isDodgingAnimals: true, isWrongGali: true },
];
for (let level = 1; level < course.levels.length; level++) {
  BOTS.push({ name: `retry from ${course.levels[level].id}, night`, mustWin: true, isDay: false, isLightOn: true, isDodgingAnimals: true, level });
  BOTS.push({ name: `retry from ${course.levels[level].id}, day`, mustWin: true, isDay: true, isLightOn: false, isDodgingAnimals: false, level });
}
for (const bot of BOTS) {
  const result = runBot(bot);
  const isWon = result.run.state === 'won';
  const outcome = isWon ? `won in ${clock(result.run.time)}` : `${result.run.state} (${result.run.reason ?? 'time up'}) in the ${result.levelId}`;
  const gaps = Object.entries(result.closestGap).map(([id, gap]) => `${id} ${gap.toFixed(0)}`).join(', ');
  report(`bot ${bot.name}: must ${bot.mustWin ? 'win' : 'lose'}`, isWon === bot.mustWin && result.run.reason !== 'fell', `${outcome}, damage ${result.damage.toFixed(0)}, animals ${result.animalHits}, stalls ${result.stalls}; closest gap ${gaps}`);
}

function runBot(bot) {
  const segments = botSegments(bot.isWrongGali);
  const startS = (bot.level ? course.levelStarts[bot.level] : 0) + START_DISTANCE;
  const start = poseAt(course, startS, 0);
  const car = createCar(start.x, start.z);
  car.heading = start.heading;
  let on = locate(course, car.x, car.z, Math.floor(startS));
  const chaser = createChaser(on.s, bot.level ? CHASE.retryGap : CHASE.startGap);
  const animals = createAnimals(course);
  const battery = bot.isDay ? null : createBattery(course);
  const stalls = createStalls(course, startS);
  const run = createRun(Boolean(bot.level));
  beginRun(run);
  let segment = 0, route = densePath(segments[0]), index = nearestOnRoute(route, car), isTurningRound = false;
  let stalledSteps = 0, stallCount = 0, animalHits = 0;
  const closestGap = {};
  for (let step = 0; step < BOT_TIME_LIMIT * 60 && run.state !== 'won' && run.state !== 'lost'; step++) {
    let steer;
    if (isTurningRound) {
      // in the wrong gali's yard: full lock until facing back down the road, then on to the next segment
      const detour = detours[0];
      steer = -detour.throughSide;
      if (Math.abs(angleBetween(car.heading, poseAt(course, on.s).heading + Math.PI)) < 0.35) {
        isTurningRound = false;
        segment++;
        route = densePath([[on.s, on.lateral], [on.s - 5, -detour.throughSide * (detour.galiLateral + 6)], ...segments[segment]]);
        index = 0;
      }
    } else {
      index = nearestAhead(route, index, car, 80);
      if (index >= route.length - 8 && segment < segments.length - 1) {
        isTurningRound = true;
        continue;
      }
      steer = steerTo(car, route[Math.min(route.length - 1, index + 6)]);
    }
    const isNearGaliCorner = detours.some((detour) => [detour.entry, detour.exit].some((mouth) => Math.abs(on.s - (mouth[0] + mouth[1]) / 2) < 9));
    stalledSteps = stalls.isStalled ? stalledSteps + 1 : 0;
    if (stepStalls(stalls, on.s, stalledSteps >= STARTER_DELAY * 60 ? STALL.tapsToStart : 0) === 'stall') stallCount++;
    const surface = surfaceUnder(world, car);
    const controls = { steer, isBraking: isNearGaliCorner || isTurningRound, isBoosting: course.levels[levelIndexAt(course, on.s)].id === 'highway' };
    stepCar(car, controls, DT, { isOffRoad: Math.abs(on.lateral) > roadWidthAt(course, on.s) / 2, isOnMud: surface.isOnMud, isStalled: stalls.isStalled });
    const normal = pushOutOfProps(world, car);
    if (normal) applyHit(car, normal);
    on = locate(course, car.x, car.z, on.index);
    const isLit = bot.isLightOn && (!battery || hasCharge(battery));
    for (const knock of stepAnimals(animals, car, DT, { isLightOn: isLit, isDay: bot.isDay })) {
      if (bot.isDodgingAnimals) continue; // the clean driver steers round them: no hit
      takeKnock(car, knock);
      animalHits++;
    }
    if (battery) stepBattery(battery, car, { isLit, isBoosting: controls.isBoosting }, DT);
    stepChaser(chaser, course, { s: on.s, lateral: on.lateral, speed: car.speed }, DT);
    const levelIndex = levelIndexAt(course, on.s);
    rememberLevelStart(run, levelIndex, car.damage, battery ? battery.charge : 1);
    stepRun(run, DT, { isCaught: chaser.isCaught, isOffBridge: isOffBridge(on), isAtEnd: on.s >= course.length - RUN.finishBefore });
    const levelId = course.levels[levelIndex].id;
    closestGap[levelId] = Math.min(closestGap[levelId] ?? Infinity, on.s - chaser.s);
  }
  return { run, levelId: course.levels[levelIndexAt(course, on.s)].id, damage: car.damage, animalHits, stalls: stallCount, closestGap };
}

// the whole course as [s, lateral] points: the centre line, round the scarecrows, through the right gali at each
// block; with isWrongGali, into the first block's wrong gali first, turning round in its yard (segments split there)
function botSegments(isWrongGali) {
  const path = [[0, 0]];
  detours.forEach((detour, i) => path.push(...galiPath(detour, isWrongGali && i === 0)));
  path.push([course.length - 5, 0]);
  for (const dodge of scarecrowDodges()) {
    const at = path.findIndex((point) => point !== 'TURN' && point[0] > dodge[0][0]);
    path.splice(at, 0, ...dodge);
  }
  const segments = [[]];
  for (const point of path) {
    if (point === 'TURN') segments.push([]);
    else segments[segments.length - 1].push(point);
  }
  return segments;
}

// the mouths, the gali and back onto the road; the wrong one first if asked, ending in 'TURN' in its yard
function galiPath(detour, isWrongFirst) {
  const side = detour.throughSide, face = roadWidthAt(course, detour.from) / 2 + 0.5, gali = detour.galiLateral;
  const entry = (detour.entry[0] + detour.entry[1]) / 2, exit = (detour.exit[0] + detour.exit[1]) / 2;
  const points = [];
  if (isWrongFirst) {
    const yard = detour.from + 30, wrong = -side;
    points.push([entry - 9, -wrong], [entry - 1, wrong * face], [entry + 2, wrong * (gali - 1)], [entry + 6, wrong * gali], [yard + 10, wrong * gali], [yard + 15, wrong * (gali - 1.8)], 'TURN',
      [yard + 3, wrong * gali], [entry + 3, wrong * gali], [entry - 0.5, wrong * (gali - 2)], [entry, wrong * face], [entry, side * face], [entry, side * (gali - 2)], [entry + 5, side * gali]);
  } else {
    points.push([detour.from - 30, 0], [entry - 9, -side], [entry - 1, side * face], [entry + 2, side * (gali - 1)], [entry + 6, side * gali]);
  }
  points.push([exit - 6, side * gali], [exit - 2, side * (gali - 1)], [exit + 1, side * face], [exit + 9, side], [detour.to + 30, 0]);
  return points;
}

// round each scarecrow standing on the khet road, on its far side
function scarecrowDodges() {
  return layout.filter((entry) => entry.kit === 'scarecrow').flatMap((entry) => entry.poses).map((pose) => {
    const scarecrow = locate(course, pose.x, pose.z, nearestCourseIndex(pose));
    const lateral = -Math.sign(scarecrow.lateral) * 1.3;
    return [[scarecrow.s - 12, lateral], [scarecrow.s + 6, lateral], [scarecrow.s + 14, 0]];
  });
}

// ---------- helpers ----------

function densePath(points) {
  const route = [];
  for (let i = 1; i < points.length; i++) {
    const [from, to] = [points[i - 1], points[i]];
    const count = Math.max(1, Math.ceil(2 * Math.hypot(to[0] - from[0], to[1] - from[1])));
    for (let k = 0; k < count; k++) route.push(poseAt(course, from[0] + ((to[0] - from[0]) * k) / count, from[1] + ((to[1] - from[1]) * k) / count));
  }
  return route;
}

function nearestAhead(route, index, car, window) {
  let best = index;
  for (let k = index; k < Math.min(route.length, index + window); k++) {
    if (Math.hypot(route[k].x - car.x, route[k].z - car.z) < Math.hypot(route[best].x - car.x, route[best].z - car.z)) best = k;
  }
  return best;
}

function nearestOnRoute(route, car) {
  return nearestAhead(route, 0, car, route.length);
}

function nearestCourseIndex(pose) {
  let best = 0;
  course.points.forEach((point, i) => {
    if ((point.x - pose.x) ** 2 + (point.z - pose.z) ** 2 < (course.points[best].x - pose.x) ** 2 + (course.points[best].z - pose.z) ** 2) best = i;
  });
  return best;
}

function steerTo(car, target) {
  const want = Math.atan2(-(target.x - car.x), -(target.z - car.z));
  return Math.max(-1, Math.min(1, angleBetween(want, car.heading) * 3));
}

// a - b, from -PI to PI
function angleBetween(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function clock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

console.log(`\n${failures ? `${failures} check(s) FAILED` : 'all checks passed'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(failures ? 1 : 0);
