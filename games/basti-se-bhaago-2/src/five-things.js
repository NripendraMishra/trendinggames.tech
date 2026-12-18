// Naina's five things, all found: side by side on the dashboard before her seat, and then held out to her one after the other. The payal she puts on.
import * as THREE from 'three';

// in the car's own space. at: metres. turn: radians, as each was put down. size: times the model's. held: the same, in the driver's hand
const LAID = {
  photo: { at: [-0.6, 0.972, -0.74], turn: 0.2, size: 0.3, held: 0.4 },
  ticket: { at: [-0.45, 0.975, -0.7], turn: -0.12, size: 0.3, held: 0.42 },
  payal: { at: [-0.31, 0.992, -0.72], turn: 0.3, size: 0.28, held: 0.2 },
  chitthi: { at: [-0.16, 0.972, -0.73], turn: -0.22, size: 0.3, held: 0.4 },
  chunri: { at: [-0.38, 0.985, -0.85], turn: 0.05, size: 0.34, held: 0.22 },
};
const WORN = { bone: 'foot_l', size: 0.23, up: 0.035 }; // metres over the ankle
const LIES = -1.32; // radians: nearly flat, raised a little towards those who sit there
// before the camera: it comes up from below, waits there, and goes over to her
const HELD = { from: [0.1, -0.42, -0.6], at: [0.04, -0.13, -0.62], to: [0, -0.14, -1.2], comes: 0.45, shrinks: 0.35 }; // metres, seconds

/** figureOf(kind): a figure of its own, see keepsake-figures.js. hand: what it is held out from: the camera. naina: her figure. Returns { group, offer(kind or null, age, gives), wear(isOn, gone) }: gives: plots.js's GIVES. */
export function createFiveThings(figureOf, hand, naina) {
  const group = new THREE.Group();
  const figures = Object.fromEntries(Object.entries(LAID).map(([kind, { at, turn, size }]) => {
    const laid = figureOf(kind);
    laid.position.set(...at);
    laid.rotation.set(LIES, turn, 0, 'YXZ');
    laid.scale.setScalar(size);
    group.add(laid);
    const held = figureOf(kind);
    held.visible = false;
    hand.add(held);
    return [kind, held];
  }));

  function offer(kind, age, { at, reaches }) {
    for (const [name, figure] of Object.entries(figures)) figure.visible = name === kind && age < reaches + HELD.shrinks;
    if (!kind) return;
    const { smoothstep } = THREE.MathUtils;
    const comes = smoothstep(age, 0, HELD.comes);
    const goes = smoothstep(age, at, reaches);
    const place = (i) => HELD.from[i] + (HELD.at[i] - HELD.from[i]) * comes + (HELD.to[i] - HELD.at[i]) * goes;
    figures[kind].position.set(place(0), place(1), place(2));
    figures[kind].rotation.set(0, Math.sin(age * 1.5 - 0.6) * 0.3, 0);
    figures[kind].scale.setScalar(LAID[kind].held * (1 - smoothstep(age, reaches, reaches + HELD.shrinks)));
  }
  const ring = figureOf('payal');
  const ankle = naina.getObjectByName(WORN.bone);
  ring.scale.setScalar(WORN.size);
  ring.rotation.x = -Math.PI / 2 + 0.15;
  ring.visible = false;
  naina.add(ring);
  /** Call it after she has been moved. */
  function wear(isOn, gone = 0) {
    ring.visible = isOn && gone < 0.5;
    if (!ring.visible) return;
    naina.worldToLocal(ankle.getWorldPosition(ring.position));
    ring.position.y += WORN.up;
  }
  return { group, offer, wear };
}
