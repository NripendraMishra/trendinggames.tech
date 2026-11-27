// Game rules on top of planck.js (Box2D port). Units are metres, y points UP.
import { World, Vec2, Chain, Box, RevoluteJoint } from 'planck';
import { createTractor, touchingGround, CAT_GROUND, CAT_VEHICLE, CAT_CARGO } from './vehicle.js';
import { createPumpkins, markLost, splitPumpkin } from './cargo.js';
import { LEVELS, buildRoad } from './levels.js';

export const STEP = 1 / 60;
// A pumpkin cracks (and no longer counts) on a hit that is both fast (approach speed at the contact,
// m/s) and hard (speed change from the contact impulse, m/s). Needing both filters out the impulse
// noise of pumpkins resting in a stacked load, which can be large while nothing actually hits.
// An object so the level checker can try other values.
export const CRACK = { speed: 4.5, dv: 7 };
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
    clock: 0, // simulation time since the level was created (drives effects)
    started: false,
    status: 'drive', // drive | won | crashed | spilled
    stars: 0,
    endAt: 0,
    flippedFor: 0,
    events: [], // {type:'lost'|'crashed'|'spilled'|'won'} for effects and sound later
    pendingLost: new Set(),
    pendingCrack: new Set(),
    chunks: [], // halves of cracked pumpkins: { body, born }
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
  // hard, fast hits crack pumpkins that are still loaded
  world.on('pre-solve', (contact) => {
    const a = contact.getFixtureA();
    const b = contact.getFixtureB();
    if (a.getUserData()?.kind !== 'pumpkin' && b.getUserData()?.kind !== 'pumpkin') return;
    const wm = contact.getWorldManifold(null);
    let speed = 0;
    for (let i = 0; i < contact.getManifold().pointCount; i++) {
      const va = a.getBody().getLinearVelocityFromWorldPoint(wm.points[i]);
      const vb = b.getBody().getLinearVelocityFromWorldPoint(wm.points[i]);
      speed = Math.max(speed, -((vb.x - va.x) * wm.normal.x + (vb.y - va.y) * wm.normal.y));
    }
    contact.approachSpeed = speed;
  });
  world.on('post-solve', (contact, impulse) => {
    if (!(contact.approachSpeed > CRACK.speed)) return;
    const n = impulse.normalImpulses;
    const sum = n[0] + (contact.getManifold().pointCount > 1 ? n[1] : 0);
    for (const f of [contact.getFixtureA(), contact.getFixtureB()]) {
      if (f.getUserData()?.kind !== 'pumpkin') continue;
      const p = f.getBody().getUserData();
      if (!p.lost && sum / f.getBody().getMass() > CRACK.dv) g.pendingCrack.add(p);
    }
  });
  return g;
}

export const delivered = (g) => g.cargo.filter((p) => !p.lost).length;
export const wrapAngle = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

// Stars in halves. Pumpkins give 1 (at least `need` delivered) up to 2 (all delivered), with a half
// star on the way for pumpkins above `need`; finishing within par adds 1. 3 stars: all pumpkins within par.
export function starsFor(level, left, time) {
  if (left < level.need) return 0;
  const extra = level.pumpkins - level.need;
  const share = left >= level.pumpkins ? 1 : Math.floor(((left - level.need) / extra) * 2) / 2;
  return Math.min(3, 1 + share + (time <= level.par ? 1 : 0));
}

const GAS_SPEED = 17; // rear wheel rad/s (r 0.65 m → ~40 km/h top speed)
const REAR_TORQUE = 48;
const FRONT_TORQUE = 14;
const BACK_SPEED = 8;
const BRAKE_REAR = 20;
const BRAKE_FRONT = 8;
const AIR_TORQUE = 26; // lean control while all tractor wheels are in the air
export const CHUNK_LIFE = 3; // seconds a broken half stays (it fades out over the last one)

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
  } else if (brake && t.chassis.getLinearVelocity().x > 0.6) {
    // brakes: hold the wheels with limited torque (about half a g), so braking alone does not crack the load
    t.rearJoint.setMotorSpeed(0);
    t.rearJoint.setMaxMotorTorque(BRAKE_REAR);
    t.frontJoint.setMotorSpeed(0);
    t.frontJoint.setMaxMotorTorque(BRAKE_FRONT);
  } else if (brake) {
    // (almost) stopped: slow reverse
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
  g.clock += STEP;

  // pumpkins: a hard hit breaks one into two halves that fly apart and fade away,
  // or one is lost when it touches the ground or ends up far from the bed
  for (const p of g.pendingCrack) {
    if (p.lost) continue;
    p.lost = true;
    p.cracked = true;
    p.lostAt = g.time;
    const pos = p.body.getPosition();
    const v = p.body.getLinearVelocity();
    g.events.push({ type: 'crack', x: pos.x, y: pos.y, vx: v.x, vy: v.y });
    for (const body of splitPumpkin(g.world, p)) {
      body.getUserData().born = g.clock;
      g.chunks.push({ body, born: g.clock });
    }
  }
  g.pendingCrack.clear();
  while (g.chunks.length && g.clock - g.chunks[0].born > CHUNK_LIFE) g.world.destroyBody(g.chunks.shift().body);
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
