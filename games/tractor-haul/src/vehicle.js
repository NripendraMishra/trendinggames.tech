// Tractor + trailer. Units: metres, y up. Positions below are local to each body.
import { Vec2, Box, Circle, WheelJoint, RevoluteJoint } from 'planck';

// Collision categories
export const CAT_GROUND = 0x1;
export const CAT_VEHICLE = 0x2;
export const CAT_CARGO = 0x4;
const VEHICLE = { filterCategoryBits: CAT_VEHICLE, filterMaskBits: CAT_GROUND | CAT_CARGO }; // parts never hit each other

// Tractor chassis (origin roughly at the rear axle height)
const BODY = { hx: 1.25, hy: 0.28, x: 0.05, y: 0 };
const HOOD = { hx: 0.55, hy: 0.21, x: 0.75, y: 0.49 };
const CAB = { hx: 0.45, hy: 0.5, x: -0.55, y: 0.78 };
const HITCH = { x: -1.55, y: -0.1 };
const REAR = { x: -0.6, y: -0.15, r: 0.65 };
const FRONT = { x: 0.95, y: -0.35, r: 0.42 };

// Trailer (origin at the middle of the bed floor)
export const BED = { hx: 1.2, floor: 0.06, wall: 0.3, wallT: 0.06 }; // wall = half height
// How lively the load is (tuned with the level checker)
export const TUNE = { bounce: 0.35, trailerHz: 5, trailerDamp: 0.8 };
const DRAWBAR = { hx: 0.4, hy: 0.05, x: 1.55, y: -0.05 };
const T_HITCH = { x: 1.95, y: -0.05 };
const T_WHEEL = { x: -0.2, y: -0.35, r: 0.4 };

export function createTractor(world, x, groundY) {
  const cy = groundY + 0.85;
  const chassis = world.createBody({ type: 'dynamic', position: Vec2(x, cy), angularDamping: 0.1 });
  const fix = (shape, kind, density = 2) => chassis.createFixture(shape, { density, friction: 0.5, ...VEHICLE, userData: { kind } });
  fix(Box(BODY.hx, BODY.hy, Vec2(BODY.x, BODY.y)), 'body', 2.4);
  fix(Box(HOOD.hx, HOOD.hy, Vec2(HOOD.x, HOOD.y)), 'hood', 1.5);
  const cab = fix(Box(CAB.hx, CAB.hy, Vec2(CAB.x, CAB.y)), 'cab', 0.6);
  fix(Box(0.2, 0.06, Vec2(HITCH.x + 0.2, HITCH.y)), 'hitch', 1);

  const wheel = (w, kind) => {
    const b = world.createBody({ type: 'dynamic', position: Vec2(x + w.x, cy + w.y), angularDamping: 0.05 });
    b.createFixture(Circle(w.r), { density: 1.2, friction: 0.95, ...VEHICLE, userData: { kind } });
    return b;
  };
  const rear = wheel(REAR, 'tyre');
  const front = wheel(FRONT, 'tyre');
  const spring = (hz) => ({ motorSpeed: 0, maxMotorTorque: 1, enableMotor: true, frequencyHz: hz, dampingRatio: 0.75 });
  const rearJoint = world.createJoint(new WheelJoint(spring(4.5), chassis, rear, rear.getPosition(), Vec2(0, 1)));
  const frontJoint = world.createJoint(new WheelJoint(spring(5), chassis, front, front.getPosition(), Vec2(0, 1)));

  // trailer
  const hitchX = x + HITCH.x;
  const hitchY = cy + HITCH.y;
  const tx = hitchX - T_HITCH.x;
  const ty = hitchY - T_HITCH.y;
  const bed = world.createBody({ type: 'dynamic', position: Vec2(tx, ty), angularDamping: 0.1 });
  const tfix = (shape, kind) => bed.createFixture(shape, { density: 1, friction: 0.7, ...VEHICLE, userData: { kind } });
  tfix(Box(BED.hx, BED.floor, Vec2(0, 0)), 'bed');
  tfix(Box(BED.wallT, BED.wall, Vec2(-BED.hx + BED.wallT, BED.wall)), 'bed');
  tfix(Box(BED.wallT, BED.wall, Vec2(BED.hx - BED.wallT, BED.wall)), 'bed');
  tfix(Box(DRAWBAR.hx, DRAWBAR.hy, Vec2(DRAWBAR.x, DRAWBAR.y)), 'drawbar');
  const tWheel = world.createBody({ type: 'dynamic', position: Vec2(tx + T_WHEEL.x, ty + T_WHEEL.y) });
  tWheel.createFixture(Circle(T_WHEEL.r), { density: 1, friction: 0.8, ...VEHICLE, userData: { kind: 'tyre' } });
  const tWheelJoint = world.createJoint(new WheelJoint({ frequencyHz: TUNE.trailerHz, dampingRatio: TUNE.trailerDamp }, bed, tWheel, tWheel.getPosition(), Vec2(0, 1)));
  const hitch = world.createJoint(
    new RevoluteJoint({ enableLimit: true, lowerAngle: -0.7, upperAngle: 0.7 }, chassis, bed, Vec2(hitchX, hitchY)),
  );

  return {
    chassis,
    cab,
    rear,
    front,
    rearJoint,
    frontJoint,
    bed,
    tWheel,
    joints: [rearJoint, frontJoint, tWheelJoint, hitch],
    bodies: [chassis, rear, front, bed, tWheel],
  };
}

export function touchingGround(body) {
  for (let ce = body.getContactList(); ce; ce = ce.next) {
    const c = ce.contact;
    if (!c.isTouching()) continue;
    const other = c.getFixtureA().getBody() === body ? c.getFixtureB() : c.getFixtureA();
    if (other.getFilterCategoryBits() !== CAT_VEHICLE) return true; // ground or a pumpkin
  }
  return false;
}
