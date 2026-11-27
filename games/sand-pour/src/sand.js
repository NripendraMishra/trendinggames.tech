// The falling-sand look of the bottles. The rules (sim.js) count sand in whole layers; this file only SHOWS it
// as grains. Every bottle is a small grid of cells (GW × GH, row 0 at the top): grains fall, slide off slopes
// steeper than 1 row per 2 cells and pile up, so a fresh layer lands as a soft mound. Grains still in the air
// inside a bottle are "free" grains (column + falling row). Each bottle is painted into a GW × GH canvas,
// one pixel per grain, which is drawn scaled up without smoothing.
import { CAP } from './sim.js';

export const GW = 12; // grains across
export const LAYER_ROWS = 9;
export const FULL_ROWS = LAYER_ROWS * CAP; // rows a full bottle fills (when flat)
export const GH = FULL_ROWS + 6; // + head room for mounds
export const WALL = 255;
const CUT = [3, 1]; // cells cut off at each side of the bottom rows: the rounded bottom

const isWall = (x, y) => {
  const r = GH - 1 - y;
  return r < CUT.length && (x < CUT[r] || x >= GW - CUT[r]);
};
let inside = 0;
for (let y = GH - FULL_ROWS; y < GH; y++) for (let x = 0; x < GW; x++) if (!isWall(x, y)) inside++;
/** Grains in one layer. */
export const PER_LAYER = Math.floor(inside / CAP);

// ---------- colours: 4 shades per sand colour, so the sand looks grainy ----------
const SHADES = [0.84, 0.93, 1, 1.08];
let palette = [[0, 0, 0]]; // index 0 unused; palette[c][s] = [r, g, b]
/** hexes: one '#rrggbb' per colour index 1..n (index 0 is "empty"). */
export function setPalette(hexes) {
  palette = [null];
  for (const h of hexes) {
    const v = parseInt(h.slice(1), 16);
    const rgb = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    palette.push(SHADES.map((k) => rgb.map((c) => Math.max(0, Math.min(255, Math.round(c * k))))));
  }
}
const randShade = () => {
  const r = Math.random();
  return r < 0.15 ? 0 : r < 0.5 ? 1 : r < 0.88 ? 2 : 3;
};
export const shadeRgb = (c, s) => palette[c][s];

// ---------- one bottle ----------
export function createTube() {
  const grid = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (isWall(x, y)) grid[y * GW + x] = WALL;
  const cv = document.createElement('canvas');
  cv.width = GW;
  cv.height = GH;
  const cx = cv.getContext('2d');
  return { grid, shade: new Uint8Array(GW * GH), stamp: new Uint32Array(GW * GH), free: [], awake: true, dirty: true, cv, cx, img: cx.createImageData(GW, GH) };
}

function place(t, x, y, c) {
  const i = y * GW + x;
  t.grid[i] = c;
  t.shade[i] = randShade();
  t.awake = true;
  t.dirty = true;
}

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
/** Column a poured grain comes down in: around the middle of the mouth. */
export const pourColumn = () => Math.max(0, Math.min(GW - 1, Math.round(GW / 2 - 0.5 + gauss() * 2)));

/** Fills a bottle as if each layer had been poured in: layers = colour indexes, bottom → top. */
export function fillTube(t, layers) {
  for (let i = 0; i < t.grid.length; i++) if (t.grid[i] !== WALL) t.grid[i] = 0;
  t.free.length = 0;
  for (const c of layers) {
    for (let k = 0; k < PER_LAYER; k++) {
      const x = pourColumn();
      let y = -1;
      while (y + 1 < GH && t.grid[(y + 1) * GW + x] === 0) y++;
      if (y >= 0) {
        const at = roll(t.grid, x, y);
        place(t, at % GW, Math.floor(at / GW), c);
      }
      if (k % 3 === 2) for (let s = 0; s < 3; s++) stepTube(t);
    }
    for (let s = 0; s < 240 && t.awake; s++) stepTube(t);
  }
  t.dirty = true;
}

let stampNow = 1;
/** One step of the sand rules for a bottle (~60 per second). */
export function stepTube(t) {
  if (!t.awake) return;
  const g = t.grid;
  const st = t.stamp;
  const now = ++stampNow;
  let moved = false;
  for (let y = GH - 2; y >= 0; y--) {
    const ltr = ((y + now) & 1) === 0;
    for (let k = 0; k < GW; k++) {
      const x = ltr ? k : GW - 1 - k;
      const i = y * GW + x;
      const c = g[i];
      if (c === 0 || c === WALL || st[i] === now) continue;
      let j = -1;
      if (g[i + GW] === 0) j = i + GW;
      else {
        const d = Math.random() < 0.5 ? 1 : -1;
        // slide down a 1:1 slope
        for (let q = 0; q < 2 && j < 0; q++) {
          const s = q ? -d : d;
          const nx = x + s;
          if (nx >= 0 && nx < GW && g[i + s] === 0 && g[i + GW + s] === 0) j = i + GW + s;
        }
        // creep along a 1:2 slope (slowly), so mounds settle lower than 45°
        if (j < 0 && Math.random() < 0.5) {
          const nx = x + 2 * d;
          if (nx >= 0 && nx < GW && g[i + d] === 0 && g[i + 2 * d] === 0 && g[i + GW + 2 * d] === 0) j = i + d;
        }
      }
      if (j < 0) continue;
      g[j] = c;
      t.shade[j] = t.shade[i];
      st[j] = now;
      g[i] = 0;
      moved = true;
    }
  }
  if (moved) t.dirty = true;
  else if (!t.free.length) t.awake = false;
}

/** Takes one grain of colour c off the top (the highest one, nearest the middle): its cell, or -1 if none is there yet. */
export function takeGrain(t, c) {
  const g = t.grid;
  for (let y = 0; y < GH; y++) {
    let best = -1;
    let bestD = 99;
    for (let x = 0; x < GW; x++) {
      if (g[y * GW + x] !== c) continue;
      const d = Math.abs(x - (GW - 1) / 2) + Math.random() * 0.9;
      if (d < bestD) {
        bestD = d;
        best = x;
      }
    }
    if (best >= 0) {
      g[y * GW + best] = 0;
      t.awake = true;
      t.dirty = true;
      return y * GW + best;
    }
  }
  return -1;
}

/** A grain enters through the mouth: column x, row y (may be above the top, < 0), falling at vy rows/s. */
export function dropIn(t, x, y, vy, c, shade) {
  t.free.push({ x, y, vy, c, s: shade });
  t.awake = true;
}

/** A grain that just landed at (x, y) runs down the slope under it at once, like real sand: returns its cell. */
function roll(g, x, y) {
  for (let n = 0; n < GH * 2; n++) {
    const i = y * GW + x;
    if (y + 1 < GH && g[i + GW] === 0) {
      y++;
      continue;
    }
    if (y + 1 >= GH) break;
    const d = Math.random() < 0.5 ? 1 : -1;
    let moved = false;
    for (const s of [d, -d]) {
      const nx = x + s;
      if (nx >= 0 && nx < GW && g[i + s] === 0 && g[i + GW + s] === 0) {
        x = nx;
        y++;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  return y * GW + x;
}

/** Free grains fall (g in rows/s²) and settle on whatever is below them. */
export function updateFree(t, dt, g) {
  if (!t.free.length) return;
  const grid = t.grid;
  for (let k = t.free.length - 1; k >= 0; k--) {
    const p = t.free[k];
    p.vy += g * dt;
    const ny = p.y + p.vy * dt;
    let land = null;
    for (let r = Math.floor(p.y); r <= Math.floor(ny); r++) {
      if (r < -1) continue;
      if (r + 1 >= GH || grid[(r + 1) * GW + p.x] !== 0) {
        land = r;
        break;
      }
    }
    if (land === null) {
      p.y = ny;
      continue;
    }
    let r = land;
    while (r >= 0 && grid[r * GW + p.x] !== 0) r--;
    let x = p.x;
    if (r < 0) {
      // this column is full to the top: come in through the nearest open one (only when a bottle is brim full)
      x = -1;
      for (let d = 1; d < GW && x < 0; d++) for (const c of [p.x - d, p.x + d]) if (x < 0 && c >= 0 && c < GW && grid[c] === 0) x = c;
      r = 0;
    }
    if (x >= 0) {
      const at = roll(grid, x, r);
      grid[at] = p.c;
      t.shade[at] = p.s;
    }
    t.free.splice(k, 1);
    t.awake = true;
    t.dirty = true;
  }
}

/** Paints the settled grains into the bottle's own little canvas (only when something changed). */
export function paintTube(t) {
  if (!t.dirty) return;
  t.dirty = false;
  const d = t.img.data;
  const g = t.grid;
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    const o = i * 4;
    if (c === 0 || c === WALL) {
      d[o + 3] = 0;
      continue;
    }
    const rgb = palette[c][t.shade[i]];
    d[o] = rgb[0];
    d[o + 1] = rgb[1];
    d[o + 2] = rgb[2];
    d[o + 3] = 255;
  }
  t.cx.putImageData(t.img, 0, 0);
}

export const newShade = randShade;
