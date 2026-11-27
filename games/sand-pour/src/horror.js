// Horror-only drawing: a crypt by candlelight. Every call site is a one-line `if (HORROR) ...` in render.js /
// main.js, so the normal game never runs any of this. All sizes are CSS pixels.
// Backdrop: a stone wall (drawn once per screen size into an offscreen canvas), candle light on it, stone
// shelves with a candle at each end, cobwebs in the top corners. Bottles get grime, a crack now and then, and
// wax seals that drip down the glass. Over the board: drifting fog, dust in the candle light, a flickering dark
// vignette and, now and then, a pair of eyes in the dark at the edge of the screen.
import { COL } from './theme.js';

const now = () => performance.now() / 1000;
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Smooth noise 0..1. */
const vnoise = (t) => {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
/** Candle light strength ~0.75..1, every candle (seed) on its own rhythm, with a rare dip. */
export function flicker(t, seed = 0) {
  const dip = vnoise(t * 0.7 + seed * 3.1) > 0.9 ? 0.75 : 1;
  return (0.78 + 0.15 * vnoise(t * 6 + seed * 17) + 0.07 * vnoise(t * 19 + seed * 5)) * dip;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- the stone wall ----------
let wall = null;
function wallCanvas(w, h, dpr) {
  const key = `${w}x${h}@${dpr}`;
  if (wall && wall.key === key) return wall.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr);
  cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COL.wallTop);
  g.addColorStop(1, COL.wallBottom);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const r = rng(7);
  const bh = Math.max(26, Math.min(60, h / 12));
  const m = Math.max(1.5, bh * 0.06); // mortar
  for (let row = 0, y = -r() * bh * 0.5; y < h; row++, y += bh) {
    let x = -r() * bh * 1.5;
    while (x < w) {
      const bw = bh * (1.3 + r() * 1.5);
      const lit = 0.025 + r() * 0.055;
      c.fillStyle = `rgba(150,135,120,${lit})`;
      c.beginPath();
      c.roundRect(x + m, y + m, bw - m * 2, bh - m * 2, m * 1.5);
      c.fill();
      // worn top edge and a dark bottom edge
      c.fillStyle = `rgba(190,175,155,${lit * 0.8})`;
      c.fillRect(x + m * 2, y + m, bw - m * 4, m);
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.fillRect(x + m * 2, y + bh - m * 2, bw - m * 4, m);
      // a chip or a crack in some stones
      if (r() < 0.18) {
        c.strokeStyle = 'rgba(0,0,0,0.45)';
        c.lineWidth = Math.max(1, m * 0.6);
        c.beginPath();
        let px = x + bw * (0.2 + r() * 0.6);
        let py = y + m;
        c.moveTo(px, py);
        for (let k = 0; k < 4; k++) {
          px += (r() - 0.5) * bh * 0.4;
          py += bh * 0.22;
          c.lineTo(px, py);
        }
        c.stroke();
      }
      x += bw;
    }
  }
  // damp stains running down from the top and moss low on the wall
  for (let k = 0; k < 6; k++) {
    const sx = r() * w;
    const sg = c.createLinearGradient(0, 0, 0, h * (0.3 + r() * 0.4));
    sg.addColorStop(0, 'rgba(0,0,0,0.35)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sg;
    c.fillRect(sx, 0, bh * (0.4 + r() * 1.2), h);
  }
  for (let k = 0; k < 5; k++) {
    const mx = r() * w;
    const my = h * (0.75 + r() * 0.25);
    const mr = bh * (1.5 + r() * 2.5);
    const mg = c.createRadialGradient(mx, my, 0, mx, my, mr);
    mg.addColorStop(0, 'rgba(40,60,30,0.28)');
    mg.addColorStop(1, 'rgba(40,60,30,0)');
    c.fillStyle = mg;
    c.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }
  wall = { key, cv };
  return cv;
}

// ---------- candles ----------
let candles = []; // flame positions this frame (for the glow over the board): { x, y, cs, seed }

/** Where the candles go: on each shelf, one past each end (the stone shelf is drawn a bit longer for them). */
function candleSpots(shelves) {
  const out = [];
  shelves.forEach((s, r) => {
    for (const side of [0, 1]) {
      const seed = r * 2 + side + 1;
      const x = side ? s.x1 + s.cs * 2.4 : s.x0 - s.cs * 2.4;
      out.push({ x, base: s.y, cs: s.cs, seed, h: s.cs * (6 + hash(seed) * 5) });
    }
  });
  return out;
}

function drawCandle(ctx, c, t) {
  const { x, base, cs, seed } = c;
  const cw = cs * 2.8;
  const top = base - c.h;
  // melted wax pooled at the foot
  ctx.fillStyle = '#9c8f72';
  ctx.beginPath();
  ctx.ellipse(x, base + cs * 0.15, cw * 0.85, cs * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // the body, lit from the flame side
  const g = ctx.createLinearGradient(x - cw / 2, 0, x + cw / 2, 0);
  g.addColorStop(0, '#6f644e');
  g.addColorStop(0.45, '#d6c9a5');
  g.addColorStop(1, '#8d8066');
  ctx.fillStyle = g;
  ctx.fillRect(x - cw / 2, top, cw, c.h);
  // drips down the side
  ctx.fillStyle = '#e2d6b4';
  for (let k = 0; k < 3; k++) {
    const dx = x - cw / 2 + cw * (0.15 + 0.32 * k) + (hash(seed * 9 + k) - 0.5) * cs * 0.3;
    const len = cs * (0.6 + hash(seed * 5 + k) * 2.2);
    ctx.beginPath();
    ctx.roundRect(dx - cs * 0.22, top, cs * 0.44, len, cs * 0.22);
    ctx.fill();
  }
  ctx.fillStyle = '#efe4c4';
  ctx.beginPath();
  ctx.ellipse(x, top, cw / 2, cs * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // wick and flame
  const f = flicker(t, seed);
  const sway = (vnoise(t * 2.3 + seed * 7) - 0.5) * cs * 0.9;
  ctx.strokeStyle = '#1a1210';
  ctx.lineWidth = Math.max(1, cs * 0.22);
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x + sway * 0.15, top - cs * 0.8);
  ctx.stroke();
  const fh = cs * (2.8 + f * 1.8);
  const fw = cs * 0.95;
  const fy = top - cs * 0.5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x + sway * 0.5, fy - fh * 0.45, 0, x + sway * 0.5, fy - fh * 0.45, cs * 6 * f);
  halo.addColorStop(0, `rgba(255,170,80,${0.5 * f})`);
  halo.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - cs * 7, fy - fh - cs * 6, cs * 14, cs * 13);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(x - fw, fy);
  ctx.bezierCurveTo(x - fw, fy - fh * 0.45, x + sway - fw * 0.2, fy - fh * 0.75, x + sway, fy - fh);
  ctx.bezierCurveTo(x + sway + fw * 0.2, fy - fh * 0.75, x + fw, fy - fh * 0.45, x + fw, fy);
  ctx.arc(x, fy, fw, 0, Math.PI);
  const fg = ctx.createRadialGradient(x, fy - fh * 0.15, 0, x, fy - fh * 0.3, fh * 0.9);
  fg.addColorStop(0, '#fffbe6');
  fg.addColorStop(0.35, '#ffd27a');
  fg.addColorStop(0.75, '#ff8a2a');
  fg.addColorStop(1, 'rgba(255,70,20,0.6)');
  ctx.fillStyle = fg;
  ctx.fill();
  candles.push({ x: x + sway * 0.5, y: fy - fh * 0.45, cs, seed });
}

// ---------- shelves: stone slabs ----------
function drawSlab(ctx, s) {
  const { cs, y } = s;
  const x0 = s.x0 - cs * 5;
  const x1 = s.x1 + cs * 5;
  const top = cs * 1.1;
  const front = cs * 1.8;
  ctx.fillStyle = COL.shelfShadow;
  ctx.fillRect(x0 + cs, y + top + front, x1 - x0 - cs * 2, cs * 1.6);
  ctx.fillStyle = COL.shelfTop;
  ctx.fillRect(x0, y, x1 - x0, top);
  ctx.fillStyle = COL.shelf;
  ctx.fillRect(x0, y + top, x1 - x0, front);
  ctx.fillStyle = COL.shelfDark;
  ctx.fillRect(x0, y + top + front - cs * 0.4, x1 - x0, cs * 0.4);
  // chips in the front edge and a crack
  const r = rng(Math.round(y));
  ctx.fillStyle = COL.shelfDark;
  for (let k = 0; k < 6; k++) {
    const cx = x0 + r() * (x1 - x0);
    ctx.beginPath();
    ctx.moveTo(cx, y + top);
    ctx.lineTo(cx + cs * (0.6 + r()), y + top);
    ctx.lineTo(cx + cs * 0.4, y + top + cs * (0.4 + r() * 0.6));
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = Math.max(1, cs * 0.18);
  ctx.beginPath();
  let px = x0 + (x1 - x0) * (0.2 + r() * 0.6);
  ctx.moveTo(px, y + top);
  for (let k = 0; k < 3; k++) ctx.lineTo((px += (r() - 0.5) * cs * 1.5), y + top + (front * (k + 1)) / 3);
  ctx.stroke();
}

// ---------- cobwebs ----------
function cobweb(ctx, x, y, size, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -1 : 1, 1);
  ctx.strokeStyle = 'rgba(210,205,190,0.16)';
  ctx.lineWidth = 1;
  const spokes = 6;
  const pts = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / (spokes - 1)) * (Math.PI / 2);
    pts.push([Math.cos(a), Math.sin(a)]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * size, Math.sin(a) * size);
    ctx.stroke();
  }
  for (let ring = 1; ring <= 5; ring++) {
    const rr = (ring / 5.4) * size;
    ctx.beginPath();
    for (let i = 0; i < spokes - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      if (i === 0) ctx.moveTo(ax * rr, ay * rr);
      // threads sag towards the corner between spokes
      ctx.quadraticCurveTo(((ax + bx) / 2) * rr * 0.8, ((ay + by) / 2) * rr * 0.8, bx * rr, by * rr);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Replaces the normal backdrop: wall, candle light on it, stone shelves, candles and cobwebs. */
export function backdrop(ctx, w, h, shelves) {
  const t = now();
  const dpr = ctx.getTransform().a;
  ctx.drawImage(wallCanvas(w, h, dpr), 0, 0, w, h);
  const spots = candleSpots(shelves);
  // warm light from the candles on the wall, plus a faint one from above the middle
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const mid = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.55);
  mid.addColorStop(0, `rgba(255,150,80,${0.07 * flicker(t, 0)})`);
  mid.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = mid;
  ctx.fillRect(0, 0, w, h);
  for (const c of spots) {
    const f = flicker(t, c.seed);
    const R = c.cs * 30 * (0.85 + f * 0.15);
    const cy = c.base - c.h - c.cs * 2;
    const g = ctx.createRadialGradient(c.x, cy, 0, c.x, cy, R);
    g.addColorStop(0, `rgba(255,140,60,${0.3 * f})`);
    g.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - R, cy - R, R * 2, R * 2);
  }
  ctx.restore();
  const web = Math.min(w, h) * 0.2;
  cobweb(ctx, 0, 0, web, false);
  cobweb(ctx, w, 0, web * 0.8, true);
  for (const s of shelves) drawSlab(ctx, s);
  candles = [];
  for (const c of spots) drawCandle(ctx, c, t);
}

// ---------- bottles ----------
/** Grime and now and then a crack on a bottle (bottle frame: 0,0 = top left of its inside). */
export function grime(ctx, s) {
  const { w, h, cs } = s;
  const seed = Math.round(s.x / cs);
  ctx.save();
  for (let k = 0; k < 3; k++) {
    const gx = w * (0.15 + hash(seed + k * 3) * 0.7);
    const gy = h * (0.1 + hash(seed * 2 + k) * 0.8);
    const gr = cs * (1.5 + hash(seed + k) * 2.5);
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, 'rgba(25,20,10,0.22)');
    g.addColorStop(1, 'rgba(25,20,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  if (hash(seed * 7) < 0.3) {
    ctx.strokeStyle = 'rgba(225,230,210,0.35)';
    ctx.lineWidth = Math.max(1, cs * 0.14);
    ctx.beginPath();
    let x = w * (0.6 + hash(seed) * 0.3);
    let y = h * 0.12;
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) ctx.lineTo((x += (hash(seed + k * 11) - 0.5) * cs * 2.2), (y += cs * 1.6));
    ctx.stroke();
  }
  ctx.restore();
}

/** Wax running down from the seal over the rim and the glass (bottle frame; the mouth is at w/2, -rim). */
export function waxDrips(ctx, s, rim, k) {
  const grow = Math.min(1, Math.max(0, (k - 0.6) / 0.4));
  if (grow <= 0) return;
  const { w, cs } = s;
  ctx.fillStyle = COL.cork;
  for (const [fx, len] of [[-0.5, 3.2], [-0.18, 1.4], [0.2, 2.5], [0.52, 4.2]]) {
    const x = w / 2 + fx * w;
    const l = cs * len * grow;
    ctx.beginPath();
    ctx.roundRect(x - cs * 0.38, -rim - cs * 0.7, cs * 0.76, l + cs * 0.7, cs * 0.38);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, -rim + l, cs * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }
  // the wax pooled over the rim
  ctx.beginPath();
  ctx.roundRect(-cs * 0.9, -rim - cs * 0.75, w + cs * 1.8, cs * 1.1 * grow + cs * 0.2, cs * 0.6);
  ctx.fill();
}

// ---------- over the board: fog, dust, darkness, eyes ----------
const motes = Array.from({ length: 36 }, (_, i) => ({ x: hash(i * 3.3), y: hash(i * 7.7), v: 0.004 + hash(i) * 0.01, ph: hash(i * 1.9) * 6 }));
const eyes = { next: now() + 6, t0: 0, x: 0, y: 0, on: false };
const EYES_T = 2.8;

function placeEyes(ui, spots) {
  for (let tries = 0; tries < 6; tries++) {
    const left = Math.random() < 0.5;
    const x = ui.w * (left ? 0.03 + Math.random() * 0.05 : 0.92 + Math.random() * 0.05);
    const y = ui.h * (0.35 + Math.random() * 0.45);
    const clear = spots.every((s) => x < s.x - s.w * 1.5 || x > s.x + s.w * 2.5 || y < s.y - s.h || y > s.y + s.h * 1.4);
    if (clear) return [x, y];
  }
  return null;
}

export function overlay(ctx, ui, spots) {
  const t = now();
  const { w, h } = ui;
  ctx.save();
  // fog low down, drifting slowly sideways
  for (let k = 0; k < 6; k++) {
    const fx = ((hash(k) * w * 1.6 + t * w * (0.008 + hash(k + 9) * 0.012)) % (w * 1.6)) - w * 0.3;
    const fy = h * (0.72 + hash(k * 5) * 0.3);
    const fr = Math.max(w, h) * (0.18 + hash(k * 2) * 0.15);
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    g.addColorStop(0, `rgba(140,150,140,${0.05 + 0.03 * vnoise(t * 0.3 + k)})`);
    g.addColorStop(1, 'rgba(140,150,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
  }
  // dust hanging in the light
  ctx.fillStyle = 'rgb(255,215,170)';
  const ds = Math.max(1.2, Math.min(w, h) * 0.0025);
  for (const m of motes) {
    const x = ((m.x + Math.sin(t * 0.3 + m.ph) * 0.02) % 1) * w;
    const y = (((m.y - t * m.v) % 1) + 1) % 1;
    ctx.globalAlpha = 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.7 + m.ph));
    ctx.fillRect(x, y * h, ds, ds);
  }
  ctx.globalAlpha = 1;
  // darkness closing in from the edges, breathing with the candle light
  const f = flicker(t, 0);
  const R = Math.hypot(w, h) / 2;
  const v = ctx.createRadialGradient(w / 2, h * 0.52, R * (0.3 + 0.04 * f), w / 2, h * 0.52, R * 1.02);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.55, `rgba(0,0,0,${0.58 - 0.1 * f})`);
  v.addColorStop(1, `rgba(0,0,0,${0.96 - 0.06 * f})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // the candles still shine through the dark
  ctx.globalCompositeOperation = 'lighter';
  for (const c of candles) {
    const r = c.cs * 9 * flicker(t, c.seed);
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
    g.addColorStop(0, 'rgba(255,170,90,0.28)');
    g.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
  }
  // now and then something watches from the dark
  if (!eyes.on && t >= eyes.next) {
    const p = placeEyes(ui, spots);
    if (p) [eyes.x, eyes.y, eyes.on, eyes.t0] = [p[0], p[1], true, t];
    else eyes.next = t + 3;
  }
  if (eyes.on) {
    const e = t - eyes.t0;
    if (e > EYES_T) {
      eyes.on = false;
      eyes.next = t + 9 + Math.random() * 12;
    } else {
      const a = Math.min(1, e / 0.6, (EYES_T - e) / 0.5);
      const blink = Math.abs(e - 1.4) < 0.09 ? 0.12 : 1;
      const er = Math.max(2.2, Math.min(w, h) * 0.0055);
      for (const sx of [-1, 1]) {
        const ex = eyes.x + sx * er * 2.6;
        const g = ctx.createRadialGradient(ex, eyes.y, 0, ex, eyes.y, er * 5);
        g.addColorStop(0, `rgba(255,40,20,${0.35 * a})`);
        g.addColorStop(1, 'rgba(255,40,20,0)');
        ctx.fillStyle = g;
        ctx.fillRect(ex - er * 5, eyes.y - er * 5, er * 10, er * 10);
        ctx.fillStyle = `rgba(255,${90 + 60 * a},60,${a})`;
        ctx.beginPath();
        ctx.ellipse(ex, eyes.y, er, er * 0.55 * blink, sx * -0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** For tests: the eyes open on the next frame. */
export function showEyes() {
  eyes.on = false;
  eyes.next = 0;
}
