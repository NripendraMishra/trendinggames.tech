// The player's eyes: they stand still at the front of the room, but breathe and drift a little, so that near things
// slide past far ones. Eye level and a normal lens. What can change must be seen on every screen: a tablet sees more above and
// below than a 16:9 screen, never less to the sides.
import { Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three';

const STAND = new Vector3(0, 1.55, 3.95);
const LOOK_AT = new Vector3(0, 1.3, -1.2);
const HEIGHT_OF_VIEW = 44; // degrees, on a 16:9 screen
const NARROWEST = 71.3; // degrees, sideways: as wide as on a 16:9 screen; a squarer one sees more above and below instead
const WIDEST = 78; // degrees, sideways: a wider screen cuts above and below instead
const TALLEST = 62; // degrees: an upright window would see the room as through a fisheye
const TALLEST_SQUARE = NARROWEST; // likewise, where the picture is never upright itself: a square one still shows the whole width
const DRIFT = { sideways: 0.07, forward: 0.05, seconds: 17 };
const JOLT = { size: 0.045, gone: 0.35, sideways: 31, up: 23 }; // of the head when she is upon us: radians, seconds until it is nearly over, and how fast
const BREATH = { up: 0.007, tilt: 0.0022, seconds: 4.2 };

/** isNeverUpright: the picture is at least as wide as it is high. Returns { camera, resize(aspect), step(seconds, fright), sideOf(thing) }. */
export function createEyes(isNeverUpright) {
  const camera = new PerspectiveCamera(HEIGHT_OF_VIEW, 1, 0.05, 40);
  const target = new Vector3();

  function resize(aspect) {
    camera.aspect = aspect;
    const heightFor = (sideways) => MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(sideways / 2)) / aspect));
    camera.fov = Math.min(MathUtils.clamp(HEIGHT_OF_VIEW, heightFor(NARROWEST), heightFor(WIDEST)), isNeverUpright ? TALLEST_SQUARE : TALLEST);
    camera.updateProjectionMatrix();
  }

  /** fright: null, or { at: the place they stare at, seconds: since it came }. */
  function step(seconds, fright = null) {
    const drift = (seconds * 2 * Math.PI) / DRIFT.seconds;
    const breath = (seconds * 2 * Math.PI) / BREATH.seconds;
    camera.position.set(
      STAND.x + DRIFT.sideways * Math.sin(drift),
      STAND.y + BREATH.up * Math.sin(breath),
      STAND.z - DRIFT.forward * (0.5 - 0.5 * Math.cos(drift * 0.63)),
    );
    camera.lookAt(target.copy(fright?.at ?? LOOK_AT));
    camera.rotateX(BREATH.tilt * Math.sin(breath - 0.6));
    camera.rotateZ(BREATH.tilt * 0.6 * Math.sin(drift * 1.7));
    if (fright) jolt(fright.seconds);
  }

  function jolt(seconds) {
    const size = JOLT.size * Math.exp((-3 * seconds) / JOLT.gone);
    camera.rotateX(size * Math.cos(JOLT.up * seconds));
    camera.rotateZ(size * Math.sin(JOLT.sideways * seconds));
  }

  /** Where the middle of a thing is seen: -1 at the left edge of the picture, 1 at the right one. */
  function sideOf(thing) {
    const middle = new Box3().setFromObject(thing).getCenter(new Vector3());
    return MathUtils.clamp(middle.project(camera).x, -1, 1);
  }

  return { camera, resize, step, sideOf };
}
