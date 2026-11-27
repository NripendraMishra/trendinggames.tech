// Loose pumpkins in the trailer bed. Squat octagons: they roll, but less than perfect circles.
import { Vec2, Polygon } from 'planck';
import { BED, TUNE, CAT_GROUND, CAT_VEHICLE, CAT_CARGO } from './vehicle.js';

const RX = 0.26;
const RY = 0.22;

function pumpkinShape(s) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    pts.push(Vec2(Math.cos(a) * RX * s, Math.sin(a) * RY * s));
  }
  return Polygon(pts);
}

// Rows from the floor up; up to 4 per row
export function createPumpkins(world, bed, count) {
  const list = [];
  const inner = BED.hx - BED.wallT * 2;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 4);
    const inRow = Math.min(4, count - row * 4);
    const col = i % 4;
    const span = inner * 2 - RX * 2 - 0.04;
    const lx = inRow === 1 ? 0 : -span / 2 + (span / (inRow - 1)) * col + (row % 2 ? 0.1 : 0);
    const ly = BED.floor + RY + 0.01 + row * (RY * 2 + 0.02);
    const s = 0.94 + ((i * 37) % 10) / 100; // slightly different sizes
    const p = bed.getWorldPoint(Vec2(lx, ly));
    const body = world.createBody({ type: 'dynamic', position: p, angle: bed.getAngle(), angularDamping: 0.6 });
    body.createFixture(pumpkinShape(s), {
      density: 0.8,
      friction: 0.75,
      restitution: TUNE.bounce,
      filterCategoryBits: CAT_CARGO,
      filterMaskBits: CAT_GROUND | CAT_VEHICLE | CAT_CARGO,
      userData: { kind: 'pumpkin' },
    });
    const pumpkin = { body, lost: false, cracked: false, lostAt: 0 };
    body.setUserData(pumpkin);
    list.push(pumpkin);
  }
  return list;
}

// A lost pumpkin keeps rolling on the ground but no longer bumps the tractor or the others.
export function markLost(p, time) {
  if (p.lost) return;
  p.lost = true;
  p.lostAt = time;
  const f = p.body.getFixtureList();
  f.setFilterData({ groupIndex: 0, categoryBits: CAT_CARGO, maskBits: CAT_GROUND });
}

// Break a pumpkin into a left and a right half (split along its local up axis). The halves fly apart,
// land in the trailer or on the road, and only bump the ground and the tractor, never the whole pumpkins.
export function splitPumpkin(world, p) {
  const old = p.body;
  const shape = old.getFixtureList().getShape();
  const v = shape.m_vertices.slice(0, shape.m_count).map((q) => Vec2(q.x, q.y));
  // vertex i sits at angle 22.5° + 45°·i: 0,1,6,7 on the right, 2–5 on the left
  const top = v[1].y;
  const bottom = v[6].y;
  const halves = [
    [Vec2(0, bottom), v[6], v[7], v[0], v[1], Vec2(0, top)],
    [Vec2(0, top), v[2], v[3], v[4], v[5], Vec2(0, bottom)],
  ];
  const pos = old.getPosition();
  const angle = old.getAngle();
  const vel = old.getLinearVelocity();
  const spin = old.getAngularVelocity();
  const side = Vec2(Math.cos(angle), Math.sin(angle)); // local +x in world space
  const bodies = halves.map((pts, i) => {
    const dir = i === 0 ? 1 : -1;
    const body = world.createBody({
      type: 'dynamic',
      position: Vec2(pos.x, pos.y),
      angle,
      angularDamping: 0.4,
      linearVelocity: Vec2(vel.x + side.x * 1.6 * dir, vel.y + side.y * 1.6 * dir + 1.2),
      angularVelocity: spin + 5 * dir,
    });
    body.createFixture(Polygon(pts), {
      density: 0.8,
      friction: 0.75,
      restitution: 0.2,
      filterCategoryBits: CAT_CARGO,
      filterMaskBits: CAT_GROUND | CAT_VEHICLE,
      userData: { kind: 'chunk' },
    });
    body.setUserData({ chunk: true });
    return body;
  });
  world.destroyBody(old);
  p.body = bodies[0];
  return bodies;
}
