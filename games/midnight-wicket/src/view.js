// The camera: behind the batsman, a little above, looking down the pitch at the bowler.
// Pure maths, no DOM, so tests and the sim can use it too.
// World units are metres: x = across the pitch (+ is the off side, to the right on screen),
// y = up, z = along the pitch (0 = the batsman's stumps, PITCH_LENGTH = the bowler's stumps).

export const PITCH_LENGTH = 20.12;
export const PITCH_WIDTH = 3.05;
export const POPPING_CREASE = 1.22; // in front of each set of stumps
export const GROUND_CENTRE_Z = PITCH_LENGTH / 2;
export const BOUNDARY_RADIUS = 62;

// Camera study: eye-level-ish and a normal lens (~38° vertical) so the ghost bowler later reads as a threat that
// runs straight at the viewer; aimed at the subjects (between batsman and bowler), never at an empty spot.
const CAMERA = { x: 0.9, y: 2.35, z: -5.2 }; // off side of the batsman, so his body never hides the ball coming in
const AIM = { x: 0.1, y: 0.9, z: 12 };
const VERTICAL_FOV = (38 * Math.PI) / 180;
// upright phones: the lens never gets narrower than this across, so the bowler, both ends of the pitch and some of
// the ground around still fit (38° vertical on a tall screen would be only ~18° across); wide screens never reach it
const MIN_HORIZONTAL_FOV = (34 * Math.PI) / 180;
const NEAR = 0.2;

/** A camera for a screen of width x height (CSS pixels). sway = small hand-held offsets in metres. */
export function createView(width, height, sway = { x: 0, y: 0 }) {
  const pos = { x: CAMERA.x + sway.x, y: CAMERA.y + sway.y, z: CAMERA.z };
  const forward = normalize({ x: AIM.x - pos.x, y: AIM.y - pos.y, z: AIM.z - pos.z });
  const right = normalize({ x: forward.z, y: 0, z: -forward.x }); // worldUp × forward, no roll
  const up = cross(forward, right);
  const focal = Math.min(height / 2 / Math.tan(VERTICAL_FOV / 2), width / 2 / Math.tan(MIN_HORIZONTAL_FOV / 2));
  return { width, height, pos, forward, right, up, focal };
}

/** Screen position of a world point, or null when it is behind the camera. scale = pixels per metre there. */
export function project(view, x, y, z) {
  const dx = x - view.pos.x;
  const dy = y - view.pos.y;
  const dz = z - view.pos.z;
  const depth = dx * view.forward.x + dy * view.forward.y + dz * view.forward.z;
  if (depth < NEAR) return null;
  const across = dx * view.right.x + dy * view.right.y + dz * view.right.z;
  const upward = dx * view.up.x + dy * view.up.y + dz * view.up.z;
  const scale = view.focal / depth;
  return { x: view.width / 2 + across * scale, y: view.height / 2 - upward * scale, depth, scale };
}

/** Screen y of the horizon (a ground point infinitely far ahead). */
export function horizonY(view) {
  // the camera looks a little down (forward.y < 0), so the horizon sits above the screen centre
  return view.height / 2 + (view.forward.y / Math.hypot(view.forward.x, view.forward.z)) * view.focal;
}

function normalize(v) {
  const length = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
