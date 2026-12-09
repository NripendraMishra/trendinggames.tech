// Small pictures drawn once into offscreen canvases and then stamped many times a frame: snake body beads and the
// skull head, food (flowers, laddoos, beads, souls, soul flames) and ground speckles. Stamping a picture is far
// cheaper than drawing gradients for every body point of 12 long snakes. Each picture is made on first use and kept.
// The sceneries (fair.js, graveyard.js) make their own pictures with cached().
import { COL, HORROR } from './theme.js';

export const BEAD = 64; // px of a body bead picture; the bead's radius is BEAD_R inside it
export const BEAD_R = 28;
export const FOOD = 48; // px of a food picture; the food's radius is FOOD_R inside it
export const FOOD_R = 14;

const cache = new Map();
/** The picture under this key, painted by paint(g, w, h) the first time it is asked for. */
export function cached(key, w, h, paint) {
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
export const withAlpha = (color, a) => {
  const [r, g, b] = rgbaOf(color);
  return `rgba(${r},${g},${b},${a})`;
};

// ---------- snakes ----------
/** A body bead in this colour: shiny (classic) or a glowing ghost bead (horror). */
export const bead = (color) => (HORROR ? ghostBead(color) : glossyBead(color));

/** Lit from the top left, a dark rim, a soft highlight. */
function glossyBead(color) {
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


/** A spirit bead: a soft glow of its colour around a dark, see-through core with a bright heart. */
function ghostBead(color) {
  return cached(`ghost ${color}`, BEAD, BEAD, (g) => {
    const c = BEAD / 2;
    const r = BEAD_R;
    const glow = g.createRadialGradient(c, c, r * 0.6, c, c, BEAD / 2);
    glow.addColorStop(0, withAlpha(color, 0.35));
    glow.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = glow;
    g.fillRect(0, 0, BEAD, BEAD);
    const body = g.createRadialGradient(c - r * 0.2, c - r * 0.25, r * 0.05, c, c, r);
    body.addColorStop(0, shade(color, 0.6));
    body.addColorStop(0.35, color);
    body.addColorStop(0.8, shade(color, -0.55));
    body.addColorStop(1, shade(color, -0.75));
    g.fillStyle = body;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.fill();
    // a pale rib across the bead, so the body reads like a spine
    g.strokeStyle = 'rgba(235,230,210,0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(c, c, r * 0.62, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
  });
}

export const SKULL = 96; // px of the skull picture; it faces right (forehead first), its cranium radius is SKULL_R
export const SKULL_R = 30;
/** Where the eye sockets sit in the skull picture, from its centre (px); render.js lights them live. */
export const SKULL_EYES = { x: 2, y: 13, r: 9 };

/** A skull lying face up, moving forehead first: round cranium in front, sockets, nose, jaw with teeth behind. */
export function skull() {
  return cached('skull', SKULL, SKULL, (g) => {
    const c = SKULL / 2;
    const r = SKULL_R;
    const bone = COL.skull;
    const dark = shade(bone, -0.8);
    const grad = g.createRadialGradient(c + r * 0.3, c - r * 0.25, r * 0.1, c, c, r * 1.2);
    grad.addColorStop(0, shade(bone, 0.35));
    grad.addColorStop(0.7, bone);
    grad.addColorStop(1, shade(bone, -0.4));
    // jaw behind, then the cranium over it
    g.fillStyle = shade(bone, -0.1);
    g.beginPath();
    g.roundRect(c - r * 1.05, c - r * 0.5, r * 0.9, r, r * 0.3);
    g.fill();
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(c + r * 0.1, c, r, r * 0.9, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = shade(bone, -0.5);
    g.lineWidth = 2;
    g.stroke();
    // teeth: a row across the back, between cranium and jaw
    g.fillStyle = shade(bone, 0.3);
    g.strokeStyle = dark;
    g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.rect(c - r * 0.85, c - r * 0.45 + i * r * 0.15, r * 0.22, r * 0.15);
      g.fill();
      g.stroke();
    }
    // nose: a dark upside-down heart between the eyes and the teeth
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(c - r * 0.18, c);
    g.lineTo(c - r * 0.48, c - r * 0.13);
    g.lineTo(c - r * 0.48, c + r * 0.13);
    g.fill();
    // a crack over the forehead
    g.strokeStyle = shade(bone, -0.45);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(c + r * 1.0, c - r * 0.1);
    g.lineTo(c + r * 0.75, c - r * 0.05);
    g.lineTo(c + r * 0.62, c - r * 0.25);
    g.stroke();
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

/** Big food: a laddoo with sugar specks (classic) or a soul flame (horror). */
export function bigFood(variant) {
  if (!COL.laddoo) return soulFlame(COL.food[variant % COL.food.length]);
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


/** A small ghost-fire: a teardrop flame pointing up with a white heart, in a glow. */
function soulFlame(color) {
  return cached(`flame ${color}`, FOOD, FOOD, (g) => {
    const c = FOOD / 2;
    const r = FOOD_R;
    const glow = g.createRadialGradient(c, c + r * 0.2, 0, c, c, FOOD / 2);
    glow.addColorStop(0, withAlpha(color, 0.5));
    glow.addColorStop(1, withAlpha(color, 0));
    g.fillStyle = glow;
    g.fillRect(0, 0, FOOD, FOOD);
    const flame = (k, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(c, c - r * 1.25 * k);
      g.bezierCurveTo(c + r * 0.9 * k, c - r * 0.2 * k, c + r * 0.75 * k, c + r * 0.8 * k, c, c + r * 0.8 * k);
      g.bezierCurveTo(c - r * 0.75 * k, c + r * 0.8 * k, c - r * 0.9 * k, c - r * 0.2 * k, c, c - r * 1.25 * k);
      g.fill();
    };
    flame(1, color);
    flame(0.55, '#ffffff');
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
