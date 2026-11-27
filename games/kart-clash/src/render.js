// Drawing the arena in world units (the camera transform is already set by main.js): the grass and stands outside,
// the tyre wall, the asphalt floor with its painted lines, and the obstacles. Everything is drawn in code.
import { COL } from './theme.js';
import { CONE_R } from './sim.js';

const TAU = Math.PI * 2;

// small seeded random, so the arena dressing is the same on every load
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tile(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  return c;
}

let pats = null;
function patterns(ctx) {
  if (pats) return pats;
  const asphalt = tile(512, (g, n) => {
    const r = rng(7);
    g.fillStyle = COL.asphalt;
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 10000; i++) {
      g.fillStyle = r() < 0.5 ? COL.asphaltDark : COL.asphaltLight;
      g.globalAlpha = 0.25 + r() * 0.45;
      const s = 1 + r() * 2.2;
      g.fillRect(r() * n, r() * n, s, s);
    }
    // a few darker patches and hairline cracks
    g.globalAlpha = 0.18;
    for (let i = 0; i < 9; i++) {
      g.fillStyle = COL.asphaltDark;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 20 + r() * 40, 12 + r() * 25, r() * 3, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.strokeStyle = COL.asphaltCrack;
    g.lineWidth = 1;
    g.globalAlpha = 0.6;
    for (let i = 0; i < 2; i++) {
      let x = r() * n, y = r() * n;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 9; j++) {
        x += (r() - 0.3) * 26;
        y += (r() - 0.5) * 18;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
  const grass = tile(256, (g, n) => {
    const r = rng(11);
    g.fillStyle = COL.grass;
    g.fillRect(0, 0, n, n);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 14; i++) {
      g.fillStyle = COL.grassDark;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 18 + r() * 30, 10 + r() * 18, r() * 3, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const x = r() * n, y = r() * n;
      g.strokeStyle = r() < 0.7 ? COL.grassTuft : COL.grassLight;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 4);
      g.stroke();
    }
  });
  pats = { asphalt: ctx.createPattern(asphalt, 'repeat'), grass: ctx.createPattern(grass, 'repeat') };
  return pats;
}

/** Points along a rounded rectangle (the arena edge pushed out by off), about `gap` apart. */
function edgePoints(a, off, gap) {
  const R = a.r + off;
  const x0 = a.r, y0 = a.r, x1 = a.w - a.r, y1 = a.h - a.r;
  const pts = [];
  const line = (ax, ay, bx, by) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / gap));
    for (let i = 0; i < n; i++) pts.push({ x: ax + ((bx - ax) * i) / n, y: ay + ((by - ay) * i) / n });
  };
  const arc = (cx, cy, from) => {
    const n = Math.max(2, Math.round((R * Math.PI) / 2 / gap));
    for (let i = 0; i < n; i++) {
      const t = from + ((Math.PI / 2) * i) / n;
      pts.push({ x: cx + Math.cos(t) * R, y: cy + Math.sin(t) * R });
    }
  };
  line(x0, y0 - R, x1, y0 - R);
  arc(x1, y0, -Math.PI / 2);
  line(x1 + R, y0, x1 + R, y1);
  arc(x1, y1, 0);
  line(x1, y1 + R, x0, y1 + R);
  arc(x0, y1, Math.PI / 2);
  line(x0 - R, y1, x0 - R, y0);
  arc(x0, y0, Math.PI);
  return pts;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// the dressing outside the arena is worked out once per arena
const dressCache = new Map();
function dressing(a) {
  if (dressCache.has(a.id)) return dressCache.get(a.id);
  const r = rng(a.w * 7 + a.h);
  const wall = edgePoints(a, 24, 33);
  const stands = [
    { x: a.r + 80, y: -330, w: a.w - 2 * a.r - 160, h: 210 },
    { x: a.r + 80, y: a.h + 120, w: a.w - 2 * a.r - 160, h: 210 },
  ];
  const crowd = [];
  for (const s of stands)
    for (let row = 0; row < 4; row++)
      for (let x = s.x + 26; x < s.x + s.w - 20; x += 30 + r() * 14) {
        if (r() < 0.12) continue; // empty seats
        crowd.push({
          x: x + (r() - 0.5) * 6,
          y: s.y + 32 + row * 46,
          c: COL.crowd[Math.floor(r() * COL.crowd.length)],
          skin: COL.skin[Math.floor(r() * COL.skin.length)],
          ph: r() * TAU,
          sp: 2 + r() * 3,
        });
      }
  const trees = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    trees.push({
      x: side < 0 ? -200 - r() * 380 : a.w + 200 + r() * 380,
      y: -300 + r() * (a.h + 600),
      r: 50 + r() * 45,
    });
  }
  const flags = [];
  for (let i = 0; i < 6; i++) {
    const y = a.r + ((a.h - 2 * a.r) * (i % 3 + 0.5)) / 3;
    flags.push({ x: i < 3 ? -95 : a.w + 95, y, c: COL.flags[i % COL.flags.length], ph: r() * TAU });
  }
  const d = { wall, stands, crowd, trees, flags };
  dressCache.set(a.id, d);
  return d;
}

/** Ground outside, stands, trees, tyre wall, floor and markings. view = visible world rect {x0, y0, x1, y1}. */
export function drawGround(ctx, a, view, t) {
  const P = patterns(ctx);
  const D = dressing(a);
  ctx.fillStyle = P.grass;
  ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);

  // stands with a crowd that bobs and cheers
  for (const s of D.stands) {
    ctx.fillStyle = COL.shadow;
    roundRectPath(ctx, s.x + 10, s.y + 14, s.w, s.h, 14);
    ctx.fill();
    ctx.fillStyle = COL.standDark;
    roundRectPath(ctx, s.x, s.y, s.w, s.h, 14);
    ctx.fill();
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = row % 2 ? COL.stand : COL.standDark;
      ctx.fillRect(s.x + 8, s.y + 12 + row * 46, s.w - 16, 40);
      ctx.fillStyle = COL.standLine;
      ctx.fillRect(s.x + 8, s.y + 50 + row * 46, s.w - 16, 3);
    }
  }
  for (const p of D.crowd) {
    if (p.x < view.x0 - 20 || p.x > view.x1 + 20 || p.y < view.y0 - 30 || p.y > view.y1 + 30) continue;
    const bob = Math.max(0, Math.sin(t * p.sp + p.ph)) * 5;
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 8 - bob * 0.4, 12, 9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2 - bob, 7, 0, TAU);
    ctx.fill();
  }

  // trees (shadow first, then a round crown with a lighter top)
  for (const tr of D.trees) {
    if (tr.x + tr.r < view.x0 || tr.x - tr.r > view.x1 || tr.y + tr.r < view.y0 || tr.y - tr.r > view.y1) continue;
    const sway = Math.sin(t * 0.9 + tr.x * 0.01) * 2;
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.arc(tr.x + 16, tr.y + 20, tr.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COL.treeDark;
    ctx.beginPath();
    ctx.arc(tr.x + sway, tr.y, tr.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COL.tree;
    ctx.beginPath();
    ctx.arc(tr.x + sway - tr.r * 0.12, tr.y - tr.r * 0.12, tr.r * 0.82, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COL.treeLight;
    ctx.beginPath();
    ctx.arc(tr.x + sway - tr.r * 0.3, tr.y - tr.r * 0.32, tr.r * 0.4, 0, TAU);
    ctx.fill();
  }

  // flags on poles, waving in the wind
  for (const f of D.flags) drawFlag(ctx, f.x, f.y, f.c, t + f.ph, 1);

  // floor
  ctx.fillStyle = COL.shadow;
  roundRectPath(ctx, -8, -8, a.w + 16, a.h + 16, a.r + 8);
  ctx.fill();
  ctx.fillStyle = P.asphalt;
  roundRectPath(ctx, 0, 0, a.w, a.h, a.r);
  ctx.fill();

  // curb along the edge: red and white blocks
  ctx.lineWidth = 16;
  ctx.strokeStyle = COL.curbB;
  roundRectPath(ctx, 8, 8, a.w - 16, a.h - 16, a.r - 8);
  ctx.stroke();
  ctx.strokeStyle = COL.curbA;
  ctx.setLineDash([36, 36]);
  ctx.stroke();
  ctx.setLineDash([]);

  // painted lines: an edge line, the dashed ring the karts start on, a hatched ring round the island
  ctx.strokeStyle = COL.paint;
  ctx.lineWidth = 5;
  roundRectPath(ctx, 44, 44, a.w - 88, a.h - 88, a.r - 44);
  ctx.stroke();
  const I = a.island;
  ctx.strokeStyle = COL.paintSoft;
  ctx.lineWidth = 6;
  ctx.setLineDash([46, 34]);
  ctx.beginPath();
  ctx.arc(I.x, I.y, 440, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = COL.paintYellow;
  ctx.lineWidth = 14;
  ctx.setLineDash([14, 14]);
  ctx.beginPath();
  ctx.arc(I.x, I.y, I.r + 22, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  // arrows round the ring (clockwise)
  ctx.fillStyle = COL.paintSoft;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU + TAU / 16;
    ctx.save();
    ctx.translate(I.x + Math.cos(ang) * 440, I.y + Math.sin(ang) * 440);
    ctx.rotate(ang + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-10, -22);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-10, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // start boxes
  ctx.strokeStyle = COL.paintSoft;
  ctx.lineWidth = 4;
  for (const s of a.starts) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);
    ctx.beginPath();
    ctx.moveTo(40, -30);
    ctx.lineTo(-40, -30);
    ctx.lineTo(-40, 30);
    ctx.lineTo(40, 30);
    ctx.stroke();
    ctx.restore();
  }

  // tyre wall round the outside
  for (let i = 0; i < D.wall.length; i++) {
    const p = D.wall[i];
    if (p.x < view.x0 - 30 || p.x > view.x1 + 30 || p.y < view.y0 - 30 || p.y > view.y1 + 30) continue;
    drawTyre(ctx, p.x, p.y, 18, COL.tyreBand[(i >> 1) % 2]);
  }
}

function drawFlag(ctx, x, y, color, t, s) {
  ctx.fillStyle = COL.shadow;
  ctx.beginPath();
  ctx.arc(x + 4, y + 5, 7 * s, 0, TAU);
  ctx.fill();
  // cloth, seen from above, rippling away from the pole
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 10 * s);
  const n = 6;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    ctx.lineTo(x + u * 62 * s, y - 10 * s + Math.sin(t * 5 - u * 4) * 7 * u * s);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    ctx.lineTo(x + u * 62 * s, y + 14 * s + Math.sin(t * 5 - u * 4 + 0.6) * 7 * u * s);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y - 2 * s, 30 * s, 4 * s);
  ctx.fillStyle = COL.flagPole;
  ctx.beginPath();
  ctx.arc(x, y, 6 * s, 0, TAU);
  ctx.fill();
}

function drawTyre(ctx, x, y, r, band) {
  ctx.fillStyle = COL.tyre;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  if (band) {
    ctx.strokeStyle = band;
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.74, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = COL.tyreRim;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.tyreHole;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, TAU);
  ctx.fill();
}

/** Shadows of everything that stands up (drawn before the objects, after skid marks). */
export function drawShadows(ctx, a) {
  ctx.fillStyle = COL.shadow;
  const I = a.island;
  ctx.beginPath();
  ctx.arc(I.x + 8, I.y + 10, I.r, 0, TAU);
  ctx.fill();
  for (const ty of a.tyres) {
    ctx.beginPath();
    ctx.arc(ty.x + 7, ty.y + 9, ty.r, 0, TAU);
    ctx.fill();
  }
  for (const b of a.crates) ctx.fillRect(b.x - b.w / 2 + 7, b.y - b.h / 2 + 9, b.w, b.h);
}

/** The island, tyre stacks and crates. */
export function drawObstacles(ctx, a, t) {
  const I = a.island;
  // island: grass inside a ring of tyres, a flag in the middle
  ctx.fillStyle = COL.islandDark;
  ctx.beginPath();
  ctx.arc(I.x, I.y, I.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.island;
  ctx.beginPath();
  ctx.arc(I.x - 6, I.y - 6, I.r - 26, 0, TAU);
  ctx.fill();
  const n = Math.round((TAU * (I.r - 14)) / 30);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    drawTyre(ctx, I.x + Math.cos(ang) * (I.r - 14), I.y + Math.sin(ang) * (I.r - 14), 15, COL.tyreBand[(i >> 1) % 2]);
  }
  drawFlag(ctx, I.x, I.y, COL.flags[0], t, 1.25);

  // tyre stacks: one big stack seen from above, with the tyres below peeking out
  for (const ty of a.tyres) {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + 0.3;
      drawTyre(ctx, ty.x + Math.cos(ang) * ty.r * 0.42, ty.y + Math.sin(ang) * ty.r * 0.42, ty.r * 0.56, null);
    }
    drawTyre(ctx, ty.x, ty.y, ty.r * 0.62, COL.tyreBand[0]);
  }

  // crate barriers: a row of wooden crates
  for (const b of a.crates) {
    const n2 = Math.max(1, Math.round(b.w / b.h));
    const cw = b.w / n2;
    for (let i = 0; i < n2; i++) {
      const x = b.x - b.w / 2 + i * cw, y = b.y - b.h / 2;
      ctx.fillStyle = COL.crateDark;
      ctx.fillRect(x, y, cw, b.h);
      ctx.fillStyle = COL.crate;
      ctx.fillRect(x + 3, y + 3, cw - 6, b.h - 6);
      ctx.strokeStyle = COL.crateLine;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1.5, y + 1.5, cw - 3, b.h - 3);
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 5);
      ctx.lineTo(x + cw - 5, y + b.h - 5);
      ctx.moveTo(x + cw - 5, y + 5);
      ctx.lineTo(x + 5, y + b.h - 5);
      ctx.stroke();
      ctx.fillStyle = COL.crateLight;
      ctx.fillRect(x + 3, y + 3, cw - 6, 3);
    }
  }
}

/** Loose traffic cones (top view: a square base turned with the cone, rings up to the tip). */
export function drawCones(ctx, cones) {
  const r = CONE_R;
  for (const c of cones) {
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.arc(c.x + 5, c.y + 6, r, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.a);
    ctx.fillStyle = COL.coneDark;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.fillStyle = COL.cone;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.82, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = COL.coneBand;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.5, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = COL.cone;
    ctx.beginPath();
    ctx.arc(c.x - 1, c.y - 1, r * 0.24, 0, TAU);
    ctx.fill();
  }
}
