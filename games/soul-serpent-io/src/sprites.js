// Small pictures drawn once into offscreen canvases and then stamped many times a frame: snake body beads, food
// (flowers, laddoos, beads, souls), rangoli and fair stalls. Stamping a picture is far cheaper than drawing
// gradients for every body point of 12 long snakes. Each picture is made on first use and kept.
import { COL } from './theme.js';

export const BEAD = 64; // px of a body bead picture; the bead's radius is BEAD_R inside it
export const BEAD_R = 28;
export const FOOD = 48; // px of a food picture; the food's radius is FOOD_R inside it
export const FOOD_R = 14;

const cache = new Map();
function cached(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'), w, h);
    cache.set(key, c);
  }
  return c;
}

// ---------- colours ----------
/** '#rrggbb' or 'rgba(r,g,b,a)' → [r, g, b, a]. */
function rgbaOf(color) {
  if (color.startsWith('#')) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).concat(1);
  return color.match(/[\d.]+/g).map(Number).concat(1).slice(0, 4);
}
/** Mixes a colour towards white (k > 0) or black (k < 0); keeps its alpha. */
export function shade(color, k) {
  const [r, g, b, a] = rgbaOf(color);
  const to = k > 0 ? 255 : 0;
  const m = Math.abs(k);
  const mix = (v) => Math.round(v + (to - v) * m);
  return `rgba(${mix(r)},${mix(g)},${mix(b)},${a})`;
}
const withAlpha = (color, a) => {
  const [r, g, b] = rgbaOf(color);
  return `rgba(${r},${g},${b},${a})`;
};

// ---------- snakes ----------
/** A shiny body bead in this colour: lit from the top left, a dark rim, a soft highlight. */
export function bead(color) {
  return cached(`bead ${color}`, BEAD, BEAD, (g) => {
    const c = BEAD / 2;
    const r = BEAD_R;
    const grad = g.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.1, c, c, r);
    grad.addColorStop(0, shade(color, 0.45));
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, shade(color, -0.35));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = shade(color, -0.5);
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.ellipse(c - r * 0.3, c - r * 0.42, r * 0.36, r * 0.2, -0.5, 0, Math.PI * 2);
    g.fill();
  });
}

// ---------- food ----------
/** Small food: a marigold (classic) or a small soul (horror). variant picks the colour. */
export function smallFood(variant) {
  if (!COL.petals) return soul(COL.food[variant % COL.food.length]);
  const [petal, middle] = COL.petals[variant % COL.petals.length];
  return cached(`flower ${petal}`, FOOD, FOOD, (g) => {
    const c = FOOD / 2;
    const r = FOOD_R;
    for (const [ring, size, color] of [[0.55, 0.42, shade(petal, -0.15)], [0.32, 0.36, petal]]) {
      const n = ring > 0.5 ? 10 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring;
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(c + Math.cos(a) * r * ring, c + Math.sin(a) * r * ring, r * size, r * size * 0.7, a, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = middle;
    g.beginPath();
    g.arc(c, c, r * 0.28, 0, Math.PI * 2);
    g.fill();
  });
}

/** Big food: a laddoo with sugar specks (classic) or a big soul (horror). */
export function bigFood(variant) {
  if (!COL.laddoo) return soul(COL.food[variant % COL.food.length]);
  return cached('laddoo', FOOD, FOOD, (g) => {
    const c = FOOD / 2;
    const r = FOOD_R;
    const grad = g.createRadialGradient(c - r * 0.35, c - r * 0.35, r * 0.1, c, c, r);
    grad.addColorStop(0, shade(COL.laddoo, 0.4));
    grad.addColorStop(0.6, COL.laddoo);
    grad.addColorStop(1, shade(COL.laddoo, -0.35));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.fill();
    // boondi bumps and sugar
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const d = r * (0.25 + ((i * 37) % 10) / 15);
      g.fillStyle = i % 3 ? 'rgba(255,240,200,0.55)' : 'rgba(150,70,10,0.35)';
      g.beginPath();
      g.arc(c + Math.cos(a) * d * 0.8, c + Math.sin(a) * d * 0.8, r * 0.09, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** Food left by a boosting or dead snake: a shiny bead (classic) or a soul (horror). */
export function dropFood(variant) {
  const color = COL.food[variant % COL.food.length];
  if (!COL.petals) return soul(color);
  return cached(`drop ${color}`, FOOD, FOOD, (g) => {
    const c = FOOD / 2;
    const r = FOOD_R;
    g.fillStyle = withAlpha(color, 0.25);
    g.beginPath();
    g.arc(c, c, r * 1.5, 0, Math.PI * 2);
    g.fill();
    const grad = g.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.05, c, c, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, shade(color, -0.3));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.fill();
  });
}

/** A glowing orb: white heart, coloured glow fading out. */
function soul(color) {
  return cached(`soul ${color}`, FOOD, FOOD, (g) => {
    const c = FOOD / 2;
    const grad = g.createRadialGradient(c, c, 0, c, c, FOOD / 2);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.18, color);
    grad.addColorStop(0.45, withAlpha(color, 0.35));
    grad.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, FOOD, FOOD);
  });
}

// ---------- the fair (classic only) ----------
export const RANGOLI = 256; // px of a rangoli picture
export const RANGOLI_KINDS = 6;

/** A rangoli: rings of petals and dots around a flower, colours picked by kind. */
export function rangoli(kind) {
  const cols = COL.decor.rangoli;
  const pick = (i) => cols[(kind * 3 + i) % cols.length];
  return cached(`rangoli ${kind}`, RANGOLI, RANGOLI, (g) => {
    const c = RANGOLI / 2;
    const R = RANGOLI / 2 - 4;
    const petals = (n, dist, len, wide, color, turn = 0) => {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + turn;
        g.beginPath();
        g.ellipse(c + Math.cos(a) * dist, c + Math.sin(a) * dist, len, wide, a, 0, Math.PI * 2);
        g.fill();
      }
    };
    const dots = (n, dist, size, color) => {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.beginPath();
        g.arc(c + Math.cos(a) * dist, c + Math.sin(a) * dist, size, 0, Math.PI * 2);
        g.fill();
      }
    };
    g.fillStyle = pick(0);
    g.beginPath();
    g.arc(c, c, R * 0.98, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pick(1);
    g.beginPath();
    g.arc(c, c, R * 0.86, 0, Math.PI * 2);
    g.fill();
    petals(kind % 2 ? 12 : 16, R * 0.62, R * 0.2, R * 0.09, pick(2), Math.PI / 16);
    petals(8, R * 0.36, R * 0.2, R * 0.1, pick(3));
    dots(24, R * 0.9, R * 0.035, '#ffffff');
    dots(8, R * 0.18, R * 0.05, pick(4));
    g.fillStyle = pick(5);
    g.beginPath();
    g.arc(c, c, R * 0.1, 0, Math.PI * 2);
    g.fill();
  });
}

export const STALL_W = 220;
export const STALL_H = 170;

/** A fair stall seen from above: a striped roof and a counter; the counter side faces down. */
export function stall(kind) {
  const [a, b] = COL.decor.stalls[kind % COL.decor.stalls.length];
  return cached(`stall ${kind}`, STALL_W, STALL_H, (g) => {
    const w = STALL_W;
    const h = STALL_H;
    g.fillStyle = 'rgba(40,30,10,0.25)'; // shadow
    g.fillRect(16, 22, w - 24, h - 30);
    g.fillStyle = COL.decor.wood;
    g.fillRect(14, h - 46, w - 28, 34); // counter
    g.fillStyle = shade(COL.decor.wood, 0.25);
    g.fillRect(14, h - 46, w - 28, 8);
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect(10 + ((w - 20) / stripes) * i, 10, (w - 20) / stripes + 1, h - 62);
    }
    // scalloped front edge of the roof
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.beginPath();
      g.arc(10 + ((w - 20) / stripes) * (i + 0.5), h - 52, (w - 20) / stripes / 2, 0, Math.PI);
      g.fill();
    }
    g.strokeStyle = shade(a, -0.4);
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 62);
  });
}

/** A tile of tiny speckles for the ground or the grass, as a repeating pattern. */
export function speckles(ctx, base, dot, size = 128, count = 70) {
  const tile = cached(`speckles ${base} ${dot}`, size, size, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = dot;
    for (let i = 0; i < count; i++) {
      g.beginPath();
      g.arc(rnd() * size, rnd() * size, 0.8 + rnd() * 1.8, 0, Math.PI * 2);
      g.fill();
    }
  });
  return ctx.createPattern(tile, 'repeat');
}
