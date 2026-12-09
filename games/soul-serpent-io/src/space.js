// Small helpers for drawing only what is on screen, shared by the renderer and the two sceneries.

/** The world rect on screen, with a margin: { x0, y0, x1, y1 }. cam = { x, y, z }. */
export function viewOf(cam, w, h, margin = 0) {
  const hw = w / 2 / cam.z + margin;
  const hh = h / 2 / cam.z + margin;
  return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh };
}

export const inView = (v, x, y, r) => x + r > v.x0 && x - r < v.x1 && y + r > v.y0 && y - r < v.y1;

/** A stable pseudo-random number for a grid cell: same cell, same scenery. */
export const hashOf = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Calls visit(x, y, hash) for every cell of a grid that touches the view (one cell of margin). */
export function eachCell(view, cell, visit) {
  const c0 = Math.floor(view.x0 / cell) - 1;
  const r0 = Math.floor(view.y0 / cell) - 1;
  for (let cy = r0; cy * cell < view.y1 + cell; cy++) for (let cx = c0; cx * cell < view.x1 + cell; cx++) visit(cx, cy, hashOf(cx, cy));
}
