// The cameras. They look at the people and the ball, a moment late, as a person holding one would.
import { MathUtils, Vector3 } from 'three';
import { FAR_CREASE, MIDDLE } from './field.js';

const LAG = 0.24; // seconds behind what it follows
const TALL = 9; // metres of the field round the ball that a camera keeps in the picture
const CLOSEST = 9; // degrees
const WIDE = 31;
const HOME = new Vector3(0, 0.6, MIDDLE - 2); // where the eye goes when the ball is thrown in: the two who run
const EDGE_SEEN = 0.22; // seconds after an edge before it cuts to the other end
const HIT_SEEN = 0.42; // the same for a shot towards the bowler
const CENTRE = new Vector3(0, 1, MIDDLE);
const BESIDE_MENU = 0.17; // of the width that the middle of a view behind the menu is moved to the right

/** The lens for a ball: closer the farther it is away, so that the man who goes for it can be seen. */
function lensFor(place, ball, widest) {
  const far = Math.hypot(ball.x - place.x, ball.y - place.y, ball.z - place.z);
  return MathUtils.clamp(2 * MathUtils.RAD2DEG * Math.atan((TALL / 2 + ball.y * 0.35) / far), CLOSEST, widest);
}

const HIGHEST = 4.5; // metres
const way = new Vector3();
const wayToBall = new Vector3();
/** Behind the menu a camera turns after a ball that is hit, but not for one that comes at it or goes past it. */
function turnAfter({ ball, sinceHit }, place, target) {
  if (sinceHit <= 0) return;
  way.subVectors(target, place).normalize();
  wayToBall.subVectors(ball, place).normalize();
  target.lerp(ball, MathUtils.smoothstep(sinceHit, 0, 1) * MathUtils.smoothstep(way.dot(wayToBall), 0.6, 0.92) * 0.8);
  target.y = Math.min(target.y, HIGHEST); // or a six would leave nothing but sky
}

/** What each camera wants at a moment. s: { ball, batter, bowler (places), sinceHit, sinceThrow (seconds, below 0 before it), isBehind (it goes behind the
 *  batter), isStraight (firmly past the bowler), shownFor (seconds since the cut) }. */
const SHOTS = {
  batting(s, place, target) {
    const away = MathUtils.smoothstep(s.sinceHit, 0.05, 1.6);
    place.set(-0.78, 2.05 + away * 1.6, -6.3 - away * 0.8);
    target.set(-0.35, 0.98, 6);
    if (s.sinceHit <= 0) return 31;
    target.lerp(s.ball, MathUtils.smoothstep(s.sinceHit, 0, 0.7));
    return MathUtils.lerp(31, lensFor(place, s.ball, 24), MathUtils.smoothstep(s.sinceHit, 0.3, 1.6));
  },
  bowling(s, place, target) {
    const z = Math.max(s.bowler.z + 6.4, FAR_CREASE + 5.4);
    place.set(-1.75, 2.35, z);
    target.set(-0.15, 0.95, 1.5);
    if (s.sinceHit <= 0) return 27;
    target.lerp(s.ball, MathUtils.smoothstep(s.sinceHit, 0, 0.6) * 0.95);
    return MathUtils.lerp(27, lensFor(place, s.ball, 24), MathUtils.smoothstep(s.sinceHit, 0.3, 1.6));
  },
  // high over the bowler, while he picks where to land it: the pitch lies open before him
  aim(s, place, target) {
    place.set(-0.5, 7.4, 21);
    target.set(-0.15, 0, 5.2);
    return 30;
  },
  // from the bowler's end, for a ball that goes behind the batter
  behind(s, place, target) {
    place.set(1.6, 4.6, 24);
    target.set(0, 0.8, -3).lerp(s.ball, MathUtils.smoothstep(s.sinceHit, 0.2, 0.9) * 0.4 + 0.5);
    return MathUtils.lerp(20, lensFor(place, s.ball, 20), MathUtils.smoothstep(s.sinceHit, 0.6, 1.8));
  },
  // low from the bowler's end, straight down the line of the stumps: was it leg before?
  replay(s, place, target) {
    place.set(0, 1.7, 9.5);
    target.set(0, 0.95, 0);
    return 17;
  },
  side(s, place, target) {
    place.set(-5.2, 0.85, 2.9);
    target.set(s.batter.x - 0.1, 0.92, s.batter.z + 0.15);
    return 33;
  },
  // Behind the menu. All three slide, the near things past the far ones, and always the same way across the picture.
  // the whole ground from the edge of the stands, sinking a little
  ground({ shownFor }, place, target) {
    const turn = 2.2 + shownFor * 0.017;
    place.set(Math.sin(turn) * 63, 17 - shownFor * 0.28, MIDDLE + Math.cos(turn) * 63);
    target.copy(CENTRE);
    return 33;
  },
  // over the shoulder of the keeper, with a long lens: the bowler runs in, the full stand close behind him
  keeper(s, place, target) {
    place.set(2.6 - s.shownFor * 0.11, 1.35, -17.5);
    target.set(0.1, 1.15, 6);
    turnAfter(s, place, target);
    return 17;
  },
  // low in the grass on the off side; it goes along with a batter who runs
  low(s, place, target) {
    place.set(-8.2, 0.55, 5.6 - s.shownFor * 0.13);
    target.set(s.batter.x * 0.5, 1.15, s.batter.z + 0.4);
    turnAfter(s, place, target);
    return 27;
  },
};

/** A ball that is hit past a camera is seen from the other end of the pitch. Left and right change places in that cut, so it is only for a ball the
 *  camera would lose: any other is followed from where it stands. */
function otherEnd(shot, { sinceHit, isBehind, isStraight }) {
  if (shot === 'batting' && isBehind && sinceHit > EDGE_SEEN) return 'behind';
  return shot === 'bowling' && isStraight && sinceHit > HIT_SEEN ? 'batting' : null;
}

export function makeCamera(camera) {
  const place = new Vector3();
  const target = new Vector3();
  const seen = new Vector3();
  const sway = new Vector3();
  let shot = 'batting';
  let isBeside = false; // a menu
  let isNew = true;
  let shown = shot;
  let shownFor = 0;
  return {
    /** isBesideMenu: whether the left of the picture is covered. */
    use(name, { isBesideMenu = false } = {}) {
      shot = name;
      isBeside = isBesideMenu;
      isNew = true;
    },
    cut() {
      isNew = true;
    },
    update(state, seconds, clock) {
      const now = otherEnd(shot, state) ?? shot;
      if (now !== shown) isNew = true;
      shown = now;
      shownFor = isNew ? 0 : shownFor + seconds;
      const isThrown = state.sinceThrow > 0 && state.sinceHit > 0;
      const home = isThrown ? MathUtils.smoothstep(state.sinceThrow, 0, 0.8) : 0;
      const fov = MathUtils.lerp(SHOTS[now]({ ...state, shownFor }, place, target), WIDE, home);
      target.lerp(HOME, home);
      const follow = isNew ? 1 : 1 - Math.exp(-seconds / LAG);
      seen.lerp(target, follow);
      camera.position.lerp(place, follow);
      camera.fov = MathUtils.lerp(camera.fov, fov, follow);
      isNew = false;
      sway.set(Math.sin(clock * 0.8) * 0.012 + Math.sin(clock * 2.1) * 0.004, Math.sin(clock * 1.1 + 2) * 0.009, 0);
      camera.lookAt(seen.x + sway.x, seen.y + sway.y, seen.z);
      if (isBeside) camera.setViewOffset(camera.aspect, 1, -BESIDE_MENU * camera.aspect, 0, camera.aspect, 1);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
  };
}
