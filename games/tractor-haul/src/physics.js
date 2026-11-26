// Physics world: planck.js (Box2D port). Units are metres, y points UP.
import { World, Vec2, Box, Circle, Chain, WheelJoint } from 'planck';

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

// Placeholder test vehicle: a box with two motor-driven, sprung wheels. Step 2 turns it into the tractor + trailer.
function createCar(world, x, y) {
  const chassis = world.createBody({ type: 'dynamic', position: Vec2(x, y + 1.1) });
  chassis.createFixture(Box(1.4, 0.35), { density: 3, friction: 0.5 }); // heavy enough that motor torque does not lift the nose

  const wheelFix = { density: 1, friction: 0.95 };
  const back = world.createBody({ type: 'dynamic', position: Vec2(x - 1.0, y + 0.45) });
  back.createFixture(Circle(0.45), wheelFix);
  const front = world.createBody({ type: 'dynamic', position: Vec2(x + 1.0, y + 0.45) });
  front.createFixture(Circle(0.45), wheelFix);

  const spring = { motorSpeed: 0, maxMotorTorque: 1, enableMotor: true, frequencyHz: 4, dampingRatio: 0.7 };
  const backJoint = world.createJoint(new WheelJoint(spring, chassis, back, back.getPosition(), Vec2(0, 1)));
  const frontJoint = world.createJoint(new WheelJoint(spring, chassis, front, front.getPosition(), Vec2(0, 1)));

  return { chassis, wheels: [back, front], joints: [backJoint, frontJoint] };
}

export function createGame() {
  const world = new World({ gravity: Vec2(0, -10) });
  const pts = terrainPoints();
  const ground = world.createBody();
  ground.createFixture(Chain(pts.map((p) => Vec2(p.x, p.y)), false), { friction: 0.9 });
  const car = createCar(world, 0, 0);
  return { world, pts, car, finishX: pts[pts.length - 2].x - 8, time: 0, won: false };
}

const GAS_SPEED = 40; // wheel rad/s
const BACK_SPEED = 18;

export function stepGame(g, input) {
  const { joints } = g.car;
  for (const j of joints) {
    if (input.gas) {
      j.setMotorSpeed(-GAS_SPEED); // negative = clockwise = drives right
      j.setMaxMotorTorque(joints.indexOf(j) === 0 ? 22 : 12);
    } else if (input.brake) {
      j.setMotorSpeed(BACK_SPEED);
      j.setMaxMotorTorque(joints.indexOf(j) === 0 ? 22 : 12);
    } else {
      j.setMotorSpeed(0);
      j.setMaxMotorTorque(0.6); // rolling resistance
    }
  }
  g.world.step(STEP, VEL_ITERS, POS_ITERS);
  g.time += STEP;
  if (!g.won && g.car.chassis.getPosition().x >= g.finishX) g.won = true;
}
