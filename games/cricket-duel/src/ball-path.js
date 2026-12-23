// Where the ball is at every moment of a delivery and of the shot after it. No drawing here: the page, the server and the
// checks can all run it. Places are { x, y, z } in metres (see field.js), times in seconds.
import { BALL_RADIUS } from './field.js';

const GRAVITY = 9.81;

/** A free flight that is at `from` at second 0 and at `to` after `time` seconds. */
export function flight(from, to, time) {
  const vx = (to.x - from.x) / time;
  const vz = (to.z - from.z) / time;
  const vy = (to.y - from.y) / time + (GRAVITY * time) / 2;
  return {
    at: (t) => ({ x: from.x + vx * t, y: from.y + vy * t - (GRAVITY * t * t) / 2, z: from.z + vz * t }),
    speed: { x: vx, y: vy, z: vz },
  };
}

/** From the hand to the pitch to `through` (at the stumps), reached after `time`, and on behind it. swing: metres it bends in the air. */
export function delivery({ release, bounce, through, time, swing = 0 }) {
  const length = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
  const before = length(release, bounce);
  const after = length(bounce, through) / 0.88; // the pitch takes some of its pace
  const landsAt = (time * before) / (before + after);
  const down = flight(release, bounce, landsAt);
  const up = flight(bounce, through, time - landsAt);
  const { x: vx, y: vy, z: vz } = up.speed;
  const landsAgain = landsAt + (2 * vy) / GRAVITY;
  const rolls = groundShot({ from: { ...up.at(landsAgain - landsAt), y: BALL_RADIUS }, angle: (Math.atan2(vx, vz) * 180) / Math.PI, speed: Math.hypot(vx, vz) * 0.6, slowing: 0.6 });
  return {
    time,
    landsAt,
    landsAgain,
    bounce,
    speed: before / landsAt,
    /** The second at which it is z metres in front of the crease. */
    timeAt: (z) => (z > bounce.z ? (landsAt * (release.z - z)) / (release.z - bounce.z) : landsAt + (bounce.z - z) / -vz),
    at(t) {
      if (t >= landsAgain) return rolls.at(t - landsAgain);
      if (t >= landsAt) return up.at(t - landsAt);
      const place = down.at(t);
      const u = t / landsAt;
      place.x += swing * 4 * u * (1 - u);
      return place;
    },
  };
}

/** The path led to `place` at second `at`, from second `from` on; before the ball lands it is not touched, so it seems to come off the pitch that way. */
export function led(path, { place, from, at }) {
  const start = Math.min(at - 0.03, Math.max(from, path.landsAt));
  const natural = path.at(at);
  return (t) => {
    const p = path.at(t);
    const u = Math.min(1, Math.max(0, (t - start) / (at - start)));
    const share = start === path.landsAt ? u : u * u;
    return { x: p.x + (place.x - natural.x) * share, y: p.y + (place.y - natural.y) * share, z: p.z + (place.z - natural.z) * share };
  };
}

/** A shot in the air: up at `lift` degrees, then it runs on along the ground. */
export function liftedShot({ from, angle, speed, lift }) {
  const turn = (angle * Math.PI) / 180;
  const up = speed * Math.sin((lift * Math.PI) / 180);
  const along = speed * Math.cos((lift * Math.PI) / 180);
  const landsAt = (up + Math.sqrt(up * up + 2 * GRAVITY * (from.y - BALL_RADIUS))) / GRAVITY;
  const place = (t) => ({ x: from.x + Math.sin(turn) * along * t, y: from.y + up * t - (GRAVITY * t * t) / 2, z: from.z + Math.cos(turn) * along * t });
  const roll = groundShot({ from: { ...place(landsAt), y: BALL_RADIUS }, angle, speed: along * 0.55, slowing: 0.6 });
  return { landsAt, carry: along * landsAt, at: (t) => (t < landsAt ? place(t) : roll.at(t - landsAt)) };
}

/** A shot along the ground: small hops that die away, slowed by the grass. angle in degrees from straight, off side negative. */
export function groundShot({ from, angle, speed, slowing = 0.33 }) {
  const turn = (angle * Math.PI) / 180;
  const hopTime = 0.42;
  return {
    at(t) {
      const far = (speed / slowing) * (1 - Math.exp(-slowing * t));
      let height = from.y;
      const drop = Math.sqrt((2 * (from.y - BALL_RADIUS)) / GRAVITY);
      if (t < drop) height = from.y - (GRAVITY * t * t) / 2;
      else {
        let left = t - drop;
        let hop = hopTime;
        while (left > hop && hop > 0.03) {
          left -= hop;
          hop *= 0.62;
        }
        height = hop > 0.03 ? BALL_RADIUS + (GRAVITY / 2) * left * (hop - left) : BALL_RADIUS;
      }
      return { x: from.x + Math.sin(turn) * far, y: height, z: from.z + Math.cos(turn) * far };
    },
  };
}
