// Game rules on top of planck.js (Box2D port). Units are metres, y points UP.
import { World, Vec2, Chain, Box, RevoluteJoint } from 'planck';
import { createTractor, touchingGround, CAT_GROUND, CAT_VEHICLE, CAT_CARGO } from './vehicle.js';
import { createPumpkins, markLost } from './cargo.js';
import { LEVELS, buildRoad } from './levels.js';

export const STEP = 1 / 60;
const VEL_ITERS = 8;
const POS_ITERS = 4;

export const groundYAt = (pts, x) => {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (b.x >= x && b.x > a.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
  }
  return 0;
};

// Plank bridge hinged to the ground at both ends. It sags and bounces under the tractor.
function createBridge(world, ground, { x0, x1, y }) {
  const n = Math.ceil((x1 - x0) / 0.8);
  const w = (x1 - x0) / n;
  const planks = [];
  let prev = ground;
  for (let i = 0; i < n; i++) {
    const plank = world.createBody({ type: 'dynamic', position: Vec2(x0 + w * (i + 0.5), y - 0.08) });
    plank.createFixture(Box(w / 2, 0.08), {
      density: 4,
      friction: 0.9,
      filterCategoryBits: CAT_GROUND,
      filterMaskBits: CAT_VEHICLE | CAT_CARGO,
      userData: { kind: 'plank' },
    });
    world.createJoint(new RevoluteJoint({}, prev, plank, Vec2(x0 + w * i, y - 0.08)));
    planks.push(plank);
    prev = plank;
  }
  world.createJoint(new RevoluteJoint({}, prev, ground, Vec2(x1, y - 0.08)));
  return planks;
}

export function createGame(levelIndex = 0) {
  const level = LEVELS[levelIndex];
  const world = new World({ gravity: Vec2(0, -10) });
  const road = buildRoad(level);
  const ground = world.createBody();
  ground.createFixture(Chain(road.pts.map((p) => Vec2(p.x, p.y)), false), {
    friction: 0.9,
    filterCategoryBits: CAT_GROUND,
    userData: { kind: 'ground' },
  });
  const planks = road.bridges.flatMap((b) => createBridge(world, ground, b));
  const tractor = createTractor(world, 4, 0);
  const cargo = createPumpkins(world, tractor.bed, level.pumpkins);
  const g = {
    levelIndex,
    level,
    world,
    pts: road.pts,
    bridges: road.bridges,
    planks,
    tractor,
    cargo,
    finishX: road.finishX,
    time: 0, // level clock: starts at the first gas / brake press
    started: false,
    status: 'drive', // drive | won | crashed | spilled
    stars: 0,
    endAt: 0,
    flippedFor: 0,
    events: [], // {type:'lost'|'crashed'|'spilled'|'won'} for effects and sound later
    pendingLost: new Set(),
    cabHit: false,
  };

  world.on('begin-contact', (c) => {
    const a = c.getFixtureA();
    const b = c.getFixtureB();
    const ka = a.getUserData()?.kind;
    const kb = b.getUserData()?.kind;
    const pair = (x, y) => (ka === x && kb === y ? [a, b] : kb === x && ka === y ? [b, a] : null);
    const pg = pair('pumpkin', 'ground');
    if (pg) g.pendingLost.add(pg[0].getBody().getUserData());
    if (pair('cab', 'ground') || pair('cab', 'plank')) g.cabHit = true;
  });
  return g;
}

export const delivered = (g) => g.cargo.filter((p) => !p.lost).length;
export const wrapAngle = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

// 1 star: finished with at least `need` pumpkins. 2: all pumpkins. 3: all pumpkins within par time.
export function starsFor(level, left, time) {
  if (left < level.need) return 0;
  if (left < level.pumpkins) return 1;
  return time <= level.par ? 3 : 2;
}

const GAS_SPEED = 17; // rear wheel rad/s (r 0.65 m → ~40 km/h top speed)
const REAR_TORQUE = 48;
const FRONT_TORQUE = 14;
const BACK_SPEED = 8;
const AIR_TORQUE = 26; // lean control while all tractor wheels are in the air

export function stepGame(g, input) {
  const t = g.tractor;
  const driving = g.status === 'drive';
  const gas = driving && input.gas;
  const brake = driving && input.brake;
  const rearR = 0.65;
  const frontR = 0.42;
  if (gas) {
    t.rearJoint.setMotorSpeed(-GAS_SPEED);
    t.rearJoint.setMaxMotorTorque(REAR_TORQUE);
    t.frontJoint.setMotorSpeed((-GAS_SPEED * rearR) / frontR);
    t.frontJoint.setMaxMotorTorque(FRONT_TORQUE);
  } else if (brake) {
    // brakes, then slow reverse once stopped
    t.rearJoint.setMotorSpeed(BACK_SPEED);
    t.rearJoint.setMaxMotorTorque(REAR_TORQUE);
    t.frontJoint.setMotorSpeed((BACK_SPEED * rearR) / frontR);
    t.frontJoint.setMaxMotorTorque(FRONT_TORQUE);
  } else {
    // coasting; after the run ends the tractor brakes to a stop
    for (const j of [t.rearJoint, t.frontJoint]) {
      j.setMotorSpeed(0);
      j.setMaxMotorTorque(driving ? 1.2 : 30);
    }
  }

  const inAir = !touchingGround(t.rear) && !touchingGround(t.front) && !touchingGround(t.chassis);
  if (inAir && (gas || brake)) t.chassis.applyTorque(gas ? AIR_TORQUE : -AIR_TORQUE, true);

  if (!g.started && (gas || brake)) g.started = true;
  g.world.step(STEP, VEL_ITERS, POS_ITERS);
  if (g.started) g.time += STEP;

  // pumpkins: lost when they touch the ground or end up far from the bed
  const bedPos = t.bed.getPosition();
  for (const p of g.cargo) {
    if (p.lost) continue;
    const pos = p.body.getPosition();
    if (g.pendingLost.has(p) || Math.hypot(pos.x - bedPos.x, pos.y - bedPos.y) > 3.2) {
      markLost(p, g.time);
      g.events.push({ type: 'lost', x: pos.x, y: pos.y });
    }
  }
  g.pendingLost.clear();

  if (g.status !== 'drive') return;
  const a = Math.abs(wrapAngle(t.chassis.getAngle()));
  g.flippedFor = a > 1.75 ? g.flippedFor + STEP : 0;
  if (g.cabHit || g.flippedFor > 1.2) end(g, 'crashed');
  else if (delivered(g) < g.level.need) end(g, 'spilled');
  else if (t.chassis.getPosition().x >= g.finishX) {
    g.stars = starsFor(g.level, delivered(g), g.time);
    end(g, 'won');
  }
}

function end(g, status) {
  g.status = status;
  g.endAt = g.time;
  const p = g.tractor.chassis.getPosition();
  g.events.push({ type: status, x: p.x, y: p.y });
}
