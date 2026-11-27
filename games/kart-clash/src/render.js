// Drawing the arena in world units (the camera transform is already set by main.js): the ground and stands outside,
// the tyre wall, the floor with its painted lines, the floor features (mud, ice, boost pads) and the obstacles.
// Everything is drawn in code. Each arena picks a floor (asphalt, concrete, dirt, snow) and an outside (grass, sand,
// snow); the trees outside follow the outside (round trees, rocks and cacti, snowy pines).
import { COL, HORROR } from './theme.js';
import { CONE_R } from './sim.js';
import * as Night from './horror.js';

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

function cracks(g, r, n, color, count) {
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.globalAlpha = 0.6;
  for (let i = 0; i < count; i++) {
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
}

/** A 512 px floor tile: specks, darker patches, and per floor: cracks, slab seams, pebbles or snow sparkle. */
function floorTile(name) {
  const F = COL.floors[name];
  return tile(512, (g, n) => {
    const r = rng(7 + name.length * 131);
    g.fillStyle = F.base;
    g.fillRect(0, 0, n, n);
    const specks = name === 'snow' ? 2500 : name === 'concrete' ? 6000 : 10000;
    for (let i = 0; i < specks; i++) {
      g.fillStyle = r() < 0.5 ? F.dark : F.light;
      g.globalAlpha = 0.25 + r() * 0.45;
      const s = 1 + r() * 2.2;
      g.fillRect(r() * n, r() * n, s, s);
    }
    g.globalAlpha = name === 'snow' ? 0.35 : 0.18;
    for (let i = 0; i < (name === 'dirt' ? 16 : 9); i++) {
      g.fillStyle = F.dark;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 20 + r() * 40, 12 + r() * 25, r() * 3, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    if (name === 'asphalt') cracks(g, r, n, F.crack, 2);
    if (name === 'concrete') {
      // slabs with seams, a few oil stains and a hairline crack
      g.strokeStyle = F.seam;
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x <= n; x += 256) {
        g.moveTo(x, 0);
        g.lineTo(x, n);
        g.moveTo(0, x);
        g.lineTo(n, x);
      }
      g.stroke();
      g.globalAlpha = 0.16;
      g.fillStyle = '#2a2a2c';
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(r() * n, r() * n, 14 + r() * 26, 10 + r() * 16, r() * 3, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
      cracks(g, r, n, F.crack, 1);
    }
    if (name === 'dirt') {
      // pebbles with a shadow and a lit top
      for (let i = 0; i < 160; i++) {
        const x = r() * n, y = r() * n, s = 1.5 + r() * 3.5;
        g.fillStyle = 'rgba(60,38,18,0.35)';
        g.beginPath();
        g.ellipse(x + 1, y + 1.5, s, s * 0.75, 0, 0, TAU);
        g.fill();
        g.fillStyle = r() < 0.5 ? F.light : F.dark;
        g.beginPath();
        g.ellipse(x, y, s, s * 0.75, 0, 0, TAU);
        g.fill();
      }
    }
    if (name === 'snow') {
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 120; i++) {
        g.globalAlpha = 0.5 + r() * 0.5;
        g.fillRect(r() * n, r() * n, 1.5, 1.5);
      }
      g.globalAlpha = 1;
    }
  });
}

/** A 256 px tile for the ground round the arena. */
function outsideTile(name) {
  const O = COL.outsides[name];
  return tile(256, (g, n) => {
    const r = rng(11 + name.length * 17);
    g.fillStyle = O.base;
    g.fillRect(0, 0, n, n);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 14; i++) {
      g.fillStyle = O.dark;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 18 + r() * 30, 10 + r() * 18, r() * 3, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.lineCap = 'round';
    if (name === 'grass') {
      g.lineWidth = 1.6;
      for (let i = 0; i < 260; i++) {
        const x = r() * n, y = r() * n;
        g.strokeStyle = r() < 0.7 ? O.tuft : O.light;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 4);
        g.stroke();
      }
    } else if (name === 'sand') {
      // wind ripples
      g.lineWidth = 2;
      for (let i = 0; i < 34; i++) {
        const x = r() * n, y = r() * n, w = 14 + r() * 22;
        g.strokeStyle = r() < 0.6 ? O.tuft : O.light;
        g.beginPath();
        g.moveTo(x - w, y);
        g.quadraticCurveTo(x, y - 5, x + w, y);
        g.stroke();
      }
    } else {
      // snow: soft drifts and sparkle
      for (let i = 0; i < 40; i++) {
        g.fillStyle = r() < 0.5 ? O.tuft : O.light;
        g.beginPath();
        g.ellipse(r() * n, r() * n, 4 + r() * 10, 2 + r() * 4, r() * 3, 0, TAU);
        g.fill();
      }
    }
  });
}

const pats = new Map();
function pattern(ctx, kind, name) {
  const key = kind + ':' + name;
  if (!pats.has(key)) pats.set(key, ctx.createPattern(kind === 'floor' ? floorTile(name) : outsideTile(name), 'repeat'));
  return pats.get(key);
}

/** Points along a rounded rectangle (the arena edge pushed out by off), about `gap` apart. */
function edgePoints(a, off, gap) {
  const R = a.r + off;
  const x0 = a.r, y0 = a.r, x1 = a.w - a.r, y1 = a.h - a.r;
  const pts = [];
  const line = (ax, ay, bx, by) => {
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 1) return;
    const n = Math.max(1, Math.round(L / gap));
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
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

// the dressing outside the arena (and the shapes of the mud and ice patches) is worked out once per arena
const dressCache = new Map();
function dressing(a) {
  if (dressCache.has(a.id)) return dressCache.get(a.id);
  const r = rng(a.w * 7 + a.h + a.id.length * 1013);
  const wall = edgePoints(a, 24, 33);
  const sw = Math.max(900, a.w - 2 * a.r - 160);
  const stands = [
    { x: a.w / 2 - sw / 2, y: -330, w: sw, h: 210 },
    { x: a.w / 2 - sw / 2, y: a.h + 120, w: sw, h: 210 },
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
  // trees (or rocks and cacti, or snowy pines) on the left and right
  const trees = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const kind = a.outside === 'sand' ? (r() < 0.55 ? 'rock' : 'cactus') : a.outside === 'snow' ? 'pine' : 'tree';
    trees.push({
      kind,
      x: side < 0 ? -200 - r() * 380 : a.w + 200 + r() * 380,
      y: -300 + r() * (a.h + 600),
      r: kind === 'rock' ? 28 + r() * 40 : kind === 'cactus' ? 26 + r() * 18 : 50 + r() * 45,
      rot: r() * TAU,
      lumps: Array.from({ length: 7 }, () => 0.75 + r() * 0.4),
    });
  }
  const flags = [];
  const tall = a.h - 2 * a.r > 300;
  for (let i = 0; i < 6; i++) {
    const y = tall ? a.r + ((a.h - 2 * a.r) * (i % 3 + 0.5)) / 3 : a.h * (0.3 + 0.2 * (i % 3));
    flags.push({ x: i < 3 ? -95 : a.w + 95, y, c: COL.flags[i % COL.flags.length], ph: r() * TAU });
  }
  // lumpy rims for mud, streaks and cracks for ice
  const mud = a.mud.map((z) => ({
    ...z,
    lumps: Array.from({ length: 12 }, (_, i) => ({ t: (i / 12) * TAU + r() * 0.3, s: 0.22 + r() * 0.18 })),
    bubbles: Array.from({ length: 5 }, () => ({ u: (r() - 0.5) * 1.3, v: (r() - 0.5) * 1.3, ph: r() })),
  }));
  const ice = a.ice.map((z) => ({
    ...z,
    streaks: Array.from({ length: 5 }, () => ({ u: (r() - 0.5) * 1.6, w: 0.05 + r() * 0.12 })),
    cracks: Array.from({ length: 3 }, () => {
      let x = z.x + (r() - 0.5) * z.rx, y = z.y + (r() - 0.5) * z.ry;
      const pts = [{ x, y }];
      const dir = r() * TAU;
      for (let j = 0; j < 6; j++) {
        x += Math.cos(dir + (r() - 0.5) * 1.4) * 34;
        y += Math.sin(dir + (r() - 0.5) * 1.4) * 34;
        pts.push({ x, y });
      }
      return pts;
    }),
  }));
  const d = { wall, stands, crowd, trees, flags, mud, ice };
  dressCache.set(a.id, d);
  return d;
}

function drawTree(ctx, tr, t) {
  if (HORROR && tr.kind === 'tree') return Night.drawDeadTree(ctx, tr, t);
  if (tr.kind === 'tree') {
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
  } else if (tr.kind === 'pine') {
    // a snowy pine from above: layered stars of branches, snow on top
    const sway = Math.sin(t * 0.8 + tr.x * 0.01) * 1.5;
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.arc(tr.x + 16, tr.y + 20, tr.r * 0.95, 0, TAU);
    ctx.fill();
    const layers = [
      [1, COL.pineDark],
      [0.72, COL.pine],
      [0.44, COL.pineSnow],
    ];
    for (const [s, c] of layers) {
      ctx.fillStyle = c;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const ang = tr.rot + (i / 16) * TAU;
        const rr = tr.r * s * (i % 2 ? 0.66 : 1);
        ctx.lineTo(tr.x + sway * s + Math.cos(ang) * rr, tr.y + Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = COL.pineSnow;
    for (let i = 0; i < 4; i++) {
      const ang = tr.rot + i * 1.7;
      ctx.beginPath();
      ctx.arc(tr.x + Math.cos(ang) * tr.r * 0.62, tr.y + Math.sin(ang) * tr.r * 0.62, tr.r * 0.12, 0, TAU);
      ctx.fill();
    }
  } else if (tr.kind === 'rock') {
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.ellipse(tr.x + 10, tr.y + 12, tr.r, tr.r * 0.8, 0, 0, TAU);
    ctx.fill();
    const poly = (s, dx, dy, c) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      tr.lumps.forEach((l, i) => {
        const ang = tr.rot + (i / tr.lumps.length) * TAU;
        ctx.lineTo(tr.x + dx + Math.cos(ang) * tr.r * l * s, tr.y + dy + Math.sin(ang) * tr.r * l * s * 0.85);
      });
      ctx.closePath();
      ctx.fill();
    };
    poly(1, 0, 0, COL.rockDark);
    poly(0.8, -3, -4, COL.rock);
    poly(0.38, -tr.r * 0.22, -tr.r * 0.24, COL.rockLight);
  } else {
    // a cactus from above: a ribbed round top with two arms, spines as dots
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.arc(tr.x + 10, tr.y + 13, tr.r, 0, TAU);
    ctx.fill();
    for (const s of [-1, 1]) {
      const ax = tr.x + Math.cos(tr.rot) * tr.r * 1.05 * s, ay = tr.y + Math.sin(tr.rot) * tr.r * 1.05 * s;
      ctx.fillStyle = COL.cactusDark;
      ctx.beginPath();
      ctx.arc(ax, ay, tr.r * 0.45, 0, TAU);
      ctx.fill();
      ctx.fillStyle = COL.cactus;
      ctx.beginPath();
      ctx.arc(ax - 2, ay - 2, tr.r * 0.34, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = COL.cactusDark;
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, tr.r * 0.8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COL.cactus;
    ctx.beginPath();
    ctx.arc(tr.x - 2, tr.y - 2, tr.r * 0.66, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = COL.cactusDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU;
      ctx.moveTo(tr.x - 2 + Math.cos(ang) * tr.r * 0.18, tr.y - 2 + Math.sin(ang) * tr.r * 0.18);
      ctx.lineTo(tr.x - 2 + Math.cos(ang) * tr.r * 0.64, tr.y - 2 + Math.sin(ang) * tr.r * 0.64);
    }
    ctx.stroke();
    ctx.fillStyle = COL.cactusLight;
    ctx.beginPath();
    ctx.arc(tr.x - tr.r * 0.2, tr.y - tr.r * 0.22, tr.r * 0.2, 0, TAU);
    ctx.fill();
  }
}

/** Mud: a lumpy dark puddle with a wet sheen and bubbles that rise and pop. */
function drawMud(ctx, z, t) {
  const blob = (grow, dx, dy) => {
    ctx.beginPath();
    ctx.ellipse(z.x + dx, z.y + dy, z.rx * grow, z.ry * grow, 0, 0, TAU);
    for (const l of z.lumps) {
      const x = z.x + dx + Math.cos(l.t) * z.rx * grow * 0.92, y = z.y + dy + Math.sin(l.t) * z.ry * grow * 0.92;
      const rr = Math.min(z.rx, z.ry) * l.s * grow;
      ctx.moveTo(x + rr, y);
      ctx.arc(x, y, rr, 0, TAU);
    }
  };
  ctx.fillStyle = COL.mudDark;
  blob(1, 0, 0);
  ctx.fill();
  ctx.fillStyle = COL.mud;
  blob(0.86, -4, -4);
  ctx.fill();
  ctx.fillStyle = COL.mudLight;
  ctx.beginPath();
  ctx.ellipse(z.x - z.rx * 0.25, z.y - z.ry * 0.3, z.rx * 0.32, z.ry * 0.12, -0.2, 0, TAU);
  ctx.ellipse(z.x + z.rx * 0.3, z.y + z.ry * 0.25, z.rx * 0.18, z.ry * 0.07, -0.2, 0, TAU);
  ctx.fill();
  // bubbles: grow, then burst into a ring
  for (const b of z.bubbles) {
    const u = (t * 0.45 + b.ph) % 1;
    const x = z.x + b.u * z.rx * 0.6, y = z.y + b.v * z.ry * 0.6;
    if (u < 0.75) {
      ctx.fillStyle = COL.mudLight;
      ctx.beginPath();
      ctx.arc(x, y, 3 + u * 8, 0, TAU);
      ctx.fill();
    } else {
      ctx.strokeStyle = COL.mudLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 9 + (u - 0.75) * 60, 0, TAU);
      ctx.stroke();
    }
  }
}

/** Ice: a glossy pale sheet, deeper blue in the middle, with shine streaks and a few cracks. */
function drawIce(ctx, z, t) {
  const g = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, Math.max(z.rx, z.ry));
  g.addColorStop(0, COL.iceDeep);
  g.addColorStop(1, COL.ice);
  ctx.save();
  ctx.translate(z.x, z.y);
  ctx.scale(1, z.ry / z.rx);
  ctx.beginPath();
  ctx.arc(0, 0, z.rx, 0, TAU);
  ctx.restore();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = COL.iceEdge;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  // shine streaks slide slowly across
  ctx.strokeStyle = COL.iceShine;
  ctx.lineCap = 'round';
  const slide = Math.sin(t * 0.4) * z.rx * 0.08;
  for (const s of z.streaks) {
    ctx.lineWidth = s.w * z.ry;
    ctx.beginPath();
    ctx.moveTo(z.x + s.u * z.rx + slide - z.ry, z.y + z.ry);
    ctx.lineTo(z.x + s.u * z.rx + slide + z.ry, z.y - z.ry);
    ctx.stroke();
  }
  ctx.strokeStyle = COL.iceCrack;
  ctx.lineWidth = 2;
  for (const c of z.cracks) {
    ctx.beginPath();
    c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.restore();
}

/** A boost pad: a dark plate with three chevrons pointing along it that light up in turn. */
function drawPad(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);
  ctx.fillStyle = COL.pad;
  roundRectPath(ctx, -66, -46, 132, 92, 16);
  ctx.fill();
  ctx.strokeStyle = COL.padEdge;
  ctx.lineWidth = 4;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const x = -34 + i * 30;
    const lit = Math.max(0, Math.sin((t * 3 - i * 0.33) * TAU) * 0.5 + 0.5);
    ctx.fillStyle = lit > 0.6 ? COL.padGlow : COL.padArrow;
    ctx.globalAlpha = 0.55 + lit * 0.45;
    ctx.beginPath();
    ctx.moveTo(x - 10, -30);
    ctx.lineTo(x + 14, 0);
    ctx.lineTo(x - 10, 30);
    ctx.lineTo(x - 22, 30);
    ctx.lineTo(x + 2, 0);
    ctx.lineTo(x - 22, -30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** Ground outside, stands, trees, tyre wall, floor, markings and floor features. view = visible world rect {x0, y0, x1, y1}. */
export function drawGround(ctx, a, view, t) {
  const D = dressing(a);
  const F = COL.floors[a.floor];
  ctx.fillStyle = pattern(ctx, 'outside', a.outside);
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
    if (HORROR) Night.drawSkull(ctx, p.x, p.y - 2 - bob);
  }

  for (const tr of D.trees) {
    if (tr.x + tr.r * 1.6 < view.x0 || tr.x - tr.r * 1.6 > view.x1 || tr.y + tr.r * 1.6 < view.y0 || tr.y - tr.r * 1.6 > view.y1) continue;
    drawTree(ctx, tr, t);
  }

  if (HORROR) Night.drawOutside(ctx, a, view, t);
  // flags on poles, waving in the wind
  for (const f of D.flags) drawFlag(ctx, f.x, f.y, f.c, t + f.ph, 1);

  // floor
  ctx.fillStyle = COL.shadow;
  roundRectPath(ctx, -8, -8, a.w + 16, a.h + 16, a.r + 8);
  ctx.fill();
  ctx.fillStyle = pattern(ctx, 'floor', a.floor);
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

  // painted lines: an edge line, dashed rings with arrows round them, a hatched ring round each island
  ctx.strokeStyle = F.paint;
  ctx.lineWidth = 5;
  roundRectPath(ctx, 44, 44, a.w - 88, a.h - 88, a.r - 44);
  ctx.stroke();
  for (const R of a.rings) {
    ctx.strokeStyle = F.paintSoft;
    ctx.lineWidth = 6;
    ctx.setLineDash([46, 34]);
    ctx.beginPath();
    ctx.arc(R.x, R.y, R.r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrows round the ring (clockwise)
    ctx.fillStyle = F.paintSoft;
    const n = Math.max(6, Math.round((R.r * TAU) / 340));
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + TAU / (2 * n);
      ctx.save();
      ctx.translate(R.x + Math.cos(ang) * R.r, R.y + Math.sin(ang) * R.r);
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
  }
  ctx.strokeStyle = COL.paintYellow;
  ctx.lineWidth = 14;
  ctx.setLineDash([14, 14]);
  for (const I of a.islands) {
    ctx.beginPath();
    ctx.arc(I.x, I.y, I.r + 22, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  if (HORROR) Night.drawFloor(ctx, a, view);
  // floor features
  for (const z of D.ice) drawIce(ctx, z, t);
  for (const z of D.mud) drawMud(ctx, z, t);
  for (const p of a.pads) drawPad(ctx, p, t);

  // start boxes
  ctx.strokeStyle = F.paintSoft;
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

/** A pinball bumper: red with a white band, a yellow cap and lights round the rim; it swells and flashes when hit. */
function drawBumper(ctx, b, flash, t) {
  const r = b.r * (1 + 0.1 * flash);
  if (flash > 0) {
    ctx.fillStyle = COL.bumperFlash + (0.5 * flash).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r + 16 + (1 - flash) * 24, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = COL.bumperDark;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.bumper;
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 2, r * 0.9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COL.bumperRing;
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - 2, r * 0.66, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = flash > 0.3 ? COL.bumperRing : COL.bumperCap;
  ctx.beginPath();
  ctx.arc(b.x - 3, b.y - 3, r * 0.42, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(b.x - r * 0.2, b.y - r * 0.22, r * 0.14, 0, TAU);
  ctx.fill();
  // lights chase round the rim
  const n = 10;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    const on = flash > 0 || (Math.floor(t * 6) + i) % 3 === 0;
    ctx.fillStyle = on ? COL.padGlow : COL.bumperDark;
    ctx.beginPath();
    ctx.arc(b.x - 2 + Math.cos(ang) * r * 0.82, b.y - 2 + Math.sin(ang) * r * 0.82, r * 0.06 + 1.5, 0, TAU);
    ctx.fill();
  }
}

/** Shadows of everything that stands up (drawn before the objects, after skid marks). */
export function drawShadows(ctx, a) {
  ctx.fillStyle = COL.shadow;
  ctx.beginPath();
  for (const I of a.islands) {
    ctx.moveTo(I.x + 8 + I.r, I.y + 10);
    ctx.arc(I.x + 8, I.y + 10, I.r, 0, TAU);
  }
  for (const ty of a.tyres) {
    ctx.moveTo(ty.x + 7 + ty.r, ty.y + 9);
    ctx.arc(ty.x + 7, ty.y + 9, ty.r, 0, TAU);
  }
  ctx.fill();
  for (const b of a.crates) ctx.fillRect(b.x - b.w / 2 + 7, b.y - b.h / 2 + 9, b.w, b.h);
}

/** The islands, tyre stacks, bumpers and crates. */
export function drawObstacles(ctx, world, t) {
  const a = world.arena;
  const O = COL.outsides[a.outside];
  // islands: grass (or sand, or snow) inside a ring of tyres, a flag in the middle
  for (const I of a.islands) {
    ctx.fillStyle = O.islandB;
    ctx.beginPath();
    ctx.arc(I.x, I.y, I.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = O.islandA;
    ctx.beginPath();
    ctx.arc(I.x - 6, I.y - 6, I.r - 26, 0, TAU);
    ctx.fill();
    const n = Math.round((TAU * (I.r - 14)) / 30);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU;
      drawTyre(ctx, I.x + Math.cos(ang) * (I.r - 14), I.y + Math.sin(ang) * (I.r - 14), 15, COL.tyreBand[(i >> 1) % 2]);
    }
    drawFlag(ctx, I.x, I.y, COL.flags[0], t, I.r >= 150 ? 1.25 : 1);
  }

  // tyre stacks: one big stack seen from above, with the tyres below peeking out; bumpers
  for (let i = 0; i < a.tyres.length; i++) {
    const ty = a.tyres[i];
    if (ty.bumper) {
      drawBumper(ctx, ty, Math.max(0, 1 - (world.t - world.bumpT[i]) / 0.3), t);
      continue;
    }
    for (let j = 0; j < 6; j++) {
      const ang = (j / 6) * TAU + 0.3;
      drawTyre(ctx, ty.x + Math.cos(ang) * ty.r * 0.42, ty.y + Math.sin(ang) * ty.r * 0.42, ty.r * 0.56, null);
    }
    drawTyre(ctx, ty.x, ty.y, ty.r * 0.62, COL.tyreBand[0]);
  }

  // crate barriers: a row (or a column) of wooden crates
  for (const b of a.crates) {
    const along = b.w >= b.h;
    const L = along ? b.w : b.h, S = along ? b.h : b.w;
    const n2 = Math.max(1, Math.round(L / S));
    const cl = L / n2;
    for (let i = 0; i < n2; i++) {
      const x = along ? b.x - b.w / 2 + i * cl : b.x - b.w / 2, y = along ? b.y - b.h / 2 : b.y - b.h / 2 + i * cl;
      const cw = along ? cl : S, ch = along ? S : cl;
      ctx.fillStyle = COL.crateDark;
      ctx.fillRect(x, y, cw, ch);
      ctx.fillStyle = COL.crate;
      ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
      ctx.strokeStyle = COL.crateLine;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 5);
      ctx.lineTo(x + cw - 5, y + ch - 5);
      ctx.moveTo(x + cw - 5, y + 5);
      ctx.lineTo(x + 5, y + ch - 5);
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

