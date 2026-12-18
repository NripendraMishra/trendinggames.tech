// The driver's head: where the camera sits in the car and how it moves.
// Camera study (~/.claude/camera_research.md): no shot is fully still (a slow breathing sway, mostly rotation); the
// head reacts ~0.25 s late to the car turning; a camera in a car moves with it. A crash shakes it: scaled to the
// impact, short and dying away, never a constant buzz. A glance aside is quick, and the road stays in view.
const EYE = { x: 0.35, y: 1.2, z: 0.02 }; // an Indian right-hand-drive car
const HEAD_LAG = 0.25; // seconds
const MOST_LAG = 0.07; // radians: how far the head trails when the car turns under it
// share of the bend ahead the eyes turn with; in a hairpin they turn further, to where the road comes out of it.
// It is the road that turns the head, not the keys: tapping them would throw the view about
const LOOK_INTO_BEND = { least: 0.25, perBend: 0.75 };
const REST_PITCH = -0.035; // radians: a little down, at the road
const LEAN = 0.02; // radians the body leans out of a turn at full steer
const GLANCE_LAG = 0.12; // seconds: a start, quicker than looking into a bend
const JOLT = { pitch: 0.007, roll: 0.004, sink: 0.004, most: 12, decay: 0.14, rate: 8 }; // per m/s of impact; m/s; seconds; Hz

/**
 * camera: a child of the car. look: the mouse's { yaw, pitch }. glance: radians to the side something has made the
 * driver look. Returns { update(car, time, dt, look, glance), jolt(impact) }.
 */
export function createDriverHead(camera) {
  let bendYaw = 0;
  let glanceYaw = 0;
  let trailing = null; // the heading the head has caught up with
  let strength = 0; // of the jolt, in m/s of impact
  let sinceJolt = 0;

  function jolt(impact) {
    if (impact <= strength) return;
    strength = Math.min(impact, JOLT.most);
    sinceJolt = 0;
  }

  function update(car, time, dt, look, glance) {
    glanceYaw += (glance - glanceYaw) * (1 - Math.exp(-dt / GLANCE_LAG));
    const follow = 1 - Math.exp(-dt / HEAD_LAG);
    bendYaw += (car.bend * (LOOK_INTO_BEND.least + LOOK_INTO_BEND.perBend * Math.abs(car.bend)) - bendYaw) * follow;
    trailing += (car.heading - (trailing ??= car.heading)) * follow;
    const behind = Math.max(-MOST_LAG, Math.min(MOST_LAG, trailing - car.heading));
    trailing = car.heading + behind;

    const speedShare = car.speed / 11;
    const breathPitch = Math.sin(time * 2 * Math.PI * 0.23) * 0.0035;
    const breathYaw = Math.sin(time * 2 * Math.PI * 0.17 + 1.3) * 0.003;
    const bump = (Math.sin(time * 7.1) * 0.6 + Math.sin(time * 9.7 + 2) * 0.4) * 0.004 * speedShare;

    sinceJolt += dt;
    strength *= Math.exp(-dt / JOLT.decay);
    const swing = sinceJolt * 2 * Math.PI * JOLT.rate;
    const nod = Math.cos(swing) * strength;
    const tilt = Math.sin(swing) * strength * JOLT.roll - car.steer * LEAN * speedShare;

    camera.position.set(EYE.x, EYE.y + bump - Math.abs(nod) * JOLT.sink, EYE.z);
    camera.rotation.set(REST_PITCH + breathPitch + look.pitch - nod * JOLT.pitch, bendYaw + behind + breathYaw + look.yaw + glanceYaw, tilt, 'YXZ');
  }
  return { update, jolt };
}
