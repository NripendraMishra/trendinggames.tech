// How the thief gets into a hiding place and out of it again: the body is moved, the feet have nothing to say. Rules only, no picture.
import { EYES } from './walker.js';

const SECONDS = { in: 0.9, out: 0.6 };
const PACE = 1.2; // metres a second: whoever crawls into a cupboard is seen as easily as one who walks

const smooth = (t) => t * t * (3 - 2 * t);
const between = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)); // -PI to PI
const within = (value, most) => Math.max(-most, Math.min(most, value));

/** Returns { nook (null: on their own feet), share (0 outside, 1 inside), isHidden, enter(nook, thief), leave(), step(dt, thief, look), reset() }. */
export function createHiding() {
  const hiding = { nook: null, share: 0, get isHidden() { return hiding.share === 1 && !isLeaving; }, enter, leave, step, reset };
  let isLeaving = false;
  let from = null;

  function reset() {
    Object.assign(hiding, { nook: null, share: 0 });
    isLeaving = false;
  }

  function enter(nook, { x, z, yaw, pitch }) {
    hiding.nook = nook;
    from = { x, z, yaw, pitch };
  }

  function leave() {
    isLeaving = true;
    from = hiding.nook.front;
  }

  /** look: { yaw, pitch }, where the player wants to look. */
  function step(dt, thief, look) {
    const { nook } = hiding;
    hiding.share = isLeaving ? Math.max(0, hiding.share - dt / SECONDS.out) : Math.min(1, hiding.share + dt / SECONDS.in);
    const share = smooth(hiding.share);
    const mix = (a, b) => a + (b - a) * share;
    Object.assign(thief, { x: mix(from.x, nook.x), z: mix(from.z, nook.z), height: mix(EYES, nook.height), speed: hiding.isHidden ? 0 : PACE });
    if (hiding.isHidden || isLeaving) {
      thief.yaw = nook.yaw + within(between(look.yaw - nook.yaw), nook.turn);
      thief.pitch = within(look.pitch, nook.pitch);
    } else {
      thief.yaw = from.yaw + between(nook.yaw - from.yaw) * share;
      thief.pitch = from.pitch * (1 - share);
    }
    if (hiding.share > 0 || !isLeaving) return;
    thief.speed = 0;
    reset();
  }

  return hiding;
}
