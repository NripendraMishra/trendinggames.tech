// Game rules on top of planck.js (Box2D port). Units are metres, y points UP.
import { World, Vec2, Chain } from 'planck';
import { createTractor, touchingGround, CAT_GROUND } from './vehicle.js';
import { createPumpkins, markLost } from './cargo.js';

export const STEP = 1 / 60;
const VEL_ITERS = 8;
const POS_ITERS = 3;

// Test road: flat start, then hills that slowly get bigger, flat finish, walls at both ends.
export function terrainPoints(length = 420) {
  const pts = [
    { x: -20, y: 12 },
    { x: -20, y: 0 },
  ];
  for (let x = -19; x <= length; x += 1) {
    const ramp = Math.min(1, Math.max(0, (x - 12) / 60)) * Math.min(1, Math.max(0, (length - 15 - x) / 20));
    const amp = 1.2 + (x / length) * 2.5;
    const y = ramp * amp * (Math.sin(x * 0.08) + 0.5 * Math.sin(x * 0.19 + 1) + 0.25 * Math.sin(x * 0.41 + 2));
    pts.push({ x, y });
  }
  pts.push({ x: length, y: 12 });
  return pts;
}

export const groundYAt = (pts, x) => {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (b.x >= x && b.x > a.x) return a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
  }
  return 0;
};

export function createGame({ pumpkins = 6 } = {}) {
  const world = new World({ gravity: Vec2(0, -10) });
  const pts = terrainPoints();
  const ground = world.createBody();
  ground.createFixture(Chain(pts.map((p) => Vec2(p.x, p.y)), false), {
    friction: 0.9,
    filterCategoryBits: CAT_GROUND,
    userData: { kind: 'ground' },
  });
  const tractor = createTractor(world, 4, 0);
  const cargo = createPumpkins(world, tractor.bed, pumpkins);
  const g = {
    world,
    pts,
    tractor,
    cargo,
    finishX: pts[pts.length - 2].x - 8,
    time: 0,
    status: 'drive', // drive | won | crashed | empty
    endAt: 0,
    flippedFor: 0,
    events: [], // {type:'lost'|'crash'|'finish'} for effects and sound later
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
    if (pair('cab', 'ground')) g.cabHit = true;
  });
  return g;
}

export const delivered = (g) => g.cargo.filter((p) => !p.lost).length;
export const wrapAngle = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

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

  g.world.step(STEP, VEL_ITERS, POS_ITERS);
  g.time += STEP;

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
  else if (g.cargo.length && delivered(g) === 0) end(g, 'empty');
  else if (t.chassis.getPosition().x >= g.finishX) end(g, 'won');
}

function end(g, status) {
  g.status = status;
  g.endAt = g.time;
  const p = g.tractor.chassis.getPosition();
  g.events.push({ type: status, x: p.x, y: p.y });
}
