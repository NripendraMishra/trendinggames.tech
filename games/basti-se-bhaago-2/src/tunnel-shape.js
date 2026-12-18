// The inside of the old tunnel: how far its walls stand from the road and how its roof runs. Plain logic, no Three.js.
// Its mouths are made to the same measures in Blender (art/props.py, tunnel).

export const TUNNEL = {
  beyond: 0.85, // metres past the road's edge: the walls
  spring: 2.4, // metres up: there the roof begins to bend over
  rise: 3.2, // metres from there to the crown
  rib: 0.2, // metres: how far the stone ribs stand out from the wall
};
export const CROWN = TUNNEL.spring + TUNNEL.rise;
const ARCH_STEPS = 12;
const FOOT = -0.3; // metres: the walls go down into the ground

/** Across the tunnel from the left foot over the crown to the right one: [{ offset (metres to the right of the middle), up, along }]. inset: metres inside the wall. along: metres over the stones from the left foot. */
export function acrossTunnel(halfWidth, inset = 0) {
  const half = halfWidth + TUNNEL.beyond - inset;
  const points = [{ offset: -half, up: FOOT }];
  for (let i = 0; i <= ARCH_STEPS; i++) {
    const angle = Math.PI * (1 - i / ARCH_STEPS);
    points.push({ offset: Math.cos(angle) * half, up: TUNNEL.spring + Math.sin(angle) * (TUNNEL.rise - inset) });
  }
  points.push({ offset: half, up: FOOT });
  let along = 0;
  return points.map((point, i) => {
    if (i) along += Math.hypot(point.offset - points[i - 1].offset, point.up - points[i - 1].up);
    return { ...point, along };
  });
}
