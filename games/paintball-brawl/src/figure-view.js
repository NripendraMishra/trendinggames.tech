// Moves a player's figure: the legs run where the player goes, the chest and the gun point where the player looks.
import { FULL } from './body-paint.js';
import { createFigure, JOINT } from './figure-model.js';
import { PLAYER } from './player.js';
import { createSpring } from './spring.js';

const STRIDE = 2.5; // metres for two steps
const SWING = { thigh: 0.95, knee: 1.25, bob: 0.06, sway: 0.05, lean: 0.16 }; // radians; bob in metres
const TWIST_MOST = 1.75; // radians the hips turn from the chest before the legs run backwards instead
const RATE = { pace: 12, hips: 12, air: 14, paint: 14 }; // per second
const BREATH = { rate: 2.1, depth: 0.012 };

const approach = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const mix = (a, b, share) => a + (b - a) * share;

const SAFE_BLINK = 5; // per second

export function createFigureView() {
  const figure = createFigure();
  const squash = createSpring(320, 17);
  const recoil = createSpring(420, 24);
  let shares = null; // as shown: new paint spreads within a moment
  let time = 0;
  let phase = 0; // radians of the stride
  let pace = 0; // 0 standing … 1 at full speed
  let hipsYaw = 0; // from the chest
  let air = 0; // 0 on the ground … 1 in a jump

  /** Turns the hips to the way of running. Returns 1, or -1 when the legs run backwards. */
  function turnHips(pose, speed, dt) {
    const course = speed > 0.5 ? wrapAngle(Math.atan2(pose.vx, pose.vz) - pose.yaw) : 0;
    const isBackward = Math.abs(course) > TWIST_MOST;
    const wanted = isBackward ? wrapAngle(course + Math.PI) : course;
    hipsYaw += (wanted * 0.8 - hipsYaw) * approach(RATE.hips, dt);
    return isBackward ? -1 : 1;
  }

  function moveLegs(rising) {
    figure.legs.forEach(({ thigh, shin }, i) => {
      const turn = phase + i * Math.PI;
      const run = { thigh: -Math.sin(turn) * SWING.thigh * pace, knee: Math.max(0, Math.cos(turn)) * SWING.knee * pace + 0.12 * pace };
      const jump = i === 0 ? { thigh: -1.1, knee: 1.5 } : { thigh: rising > 0 ? 0.35 : -0.35, knee: 0.7 };
      thigh.rotation.x = mix(run.thigh, jump.thigh, air);
      shin.rotation.x = mix(run.knee, jump.knee, air);
    });
  }

  function showPaint({ paint, safe }, dt) {
    const wanted = paint.shares.map((share) => share / FULL);
    shares = shares ? shares.map((share, i) => share + (wanted[i] - share) * approach(RATE.paint, dt)) : wanted;
    figure.showPaint(shares, paint.team, safe > 0 && (safe * SAFE_BLINK) % 1 < 0.6);
  }

  return {
    group: figure.group,
    /** The gun fires: the arms jerk up a little. */
    kick() { recoil.speed += 1.6; },
    /** The feet hit the ground at this speed (m/s): the body gives a little. */
    land(speed) { squash.speed -= Math.min(5, speed * 0.4); },
    /** pose: the player, between two steps of the simulation. */
    show(pose, dt) {
      time += dt;
      const speed = Math.hypot(pose.vx, pose.vz);
      pace += (Math.min(1, speed / PLAYER.speed) - pace) * approach(RATE.pace, dt);
      air += ((pose.isGrounded ? 0 : 1) - air) * approach(RATE.air, dt);
      const direction = turnHips(pose, speed, dt);
      phase += ((speed * dt) / STRIDE) * Math.PI * 2 * direction;
      moveLegs(pose.vy);
      showPaint(pose, dt);

      const { group, body, hips, chest, head, arms } = figure;
      const give = squash.step(0, dt);
      const bob = Math.abs(Math.cos(phase)) * SWING.bob * pace * (1 - air);
      group.position.set(pose.x, pose.y, pose.z);
      group.rotation.y = pose.yaw;
      body.position.y = JOINT.hips + bob;
      body.scale.set(1 - give * 0.4, 1 + give, 1 - give * 0.4);
      hips.rotation.y = hipsYaw;
      chest.rotation.set(SWING.lean * pace * direction - pose.pitch * 0.2, Math.sin(phase) * SWING.sway * pace, 0);
      chest.position.y = JOINT.chest + Math.sin(time * BREATH.rate) * BREATH.depth;
      head.rotation.x = -pose.pitch * 0.5 - chest.rotation.x;
      arms.rotation.x = -pose.pitch - chest.rotation.x - recoil.step(0, dt); // the gun points exactly where the player looks
    },
  };
}
