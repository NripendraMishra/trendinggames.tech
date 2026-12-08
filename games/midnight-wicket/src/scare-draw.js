// Draws the scares of scares.js. Three passes, so things sit at the right depth:
//   behind the batsman: the finale's far ghosts, the eater's dark mouth, the blood pool;
//   in front of him:    the clay hands, the near ghosts, the teeth, blood spray, the rolling helmet, ash dust;
//   over the screen:    the swooping ghost, the dark with eyes, the angry face, the jump-scare face, red flashes.
// Gore (user choice B, 2026-12-08): the finale bites the head off, with blood. Never in itch covers/screenshots.
import { COL, TXT } from './theme.js';
import { project } from './view.js';
import { STANCE, HEAD } from './batsman.js';
import { BOWLERS } from './bowlers.js';
import { drawGhost } from './bowler.js';
import { FINALE, fateOf } from './scares.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => x * x * (3 - 2 * x);
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const CIRCLE = { radius: 2.4, centreZ: STANCE.z + 0.6, spin: 0.6 }; // the finale's ring of ghosts round him
const EATER_SPOT = { x: STANCE.x + 0.05, z: STANCE.z + 0.35, rise: 0.25 }; // just behind him, head above his
const NECK = { x: STANCE.x + HEAD.x, y: HEAD.y - 0.1, z: STANCE.z };

// ---------- behind the batsman ----------

export function drawScareBehind(ctx, view, scares, match, t) {
  const scare = scares.active;
  if (scare?.kind !== 'finale' || scare.age < 0) return;
  const s = scare.age;
  drawBloodPool(ctx, view, s);
  for (const ghost of finaleGhosts(s, match)) if (ghost.place.z >= STANCE.z) drawFinaleGhost(ctx, view, ghost, s, t);
  drawMouth(ctx, view, s);
}

// ---------- in front of the batsman ----------

export function drawScareFront(ctx, view, scares, match, t) {
  const scare = scares.active;
  if (!scare || scare.age < 0) return;
  const s = scare.age;
  if (scare.kind === 'hands') drawGrabbingHands(ctx, view, s, fateOf(scares).sink);
  if (scare.kind === 'lift') drawTendrils(ctx, view, s, fateOf(scares).lift, t);
  if (scare.kind === 'dark') drawAshDust(ctx, view, s);
  if (scare.kind === 'finale') {
    for (const ghost of finaleGhosts(s, match)) if (ghost.place.z < STANCE.z) drawFinaleGhost(ctx, view, ghost, s, t);
    drawTeeth(ctx, view, s);
    drawBloodSpray(ctx, view, s);
    drawHelmet(ctx, view, s);
  }
}

// ---------- over the screen ----------

export function drawScareScreen(ctx, view, scares, match, t) {
  const scare = scares.active;
  if (!scare || scare.age < 0) return;
  const s = scare.age;
  const look = match.innings.bowling.bowler.look;
  if (scare.kind === 'swoop') drawSwoop(ctx, view, s, look);
  if (scare.kind === 'dark') drawDarkEyes(ctx, view, s, t);
  if (scare.kind === 'angry') drawLunge(ctx, view, s, look, { anger: true, hold: 1.2, end: 1.7, words: TXT.mock });
  if (scare.kind === 'finale') {
    const dark = clamp01((s - FINALE.dark[0]) / (FINALE.dark[1] - FINALE.dark[0]));
    if (dark > 0) fillScreen(ctx, view, `${COL.vignette}${0.88 * dark})`);
    if (s >= FINALE.face) drawLunge(ctx, view, s - FINALE.face, look, { bloody: true, hold: 1.0, end: 1.4 });
  }
}

// ---------- deaths ----------

/** Clay hands burst out of the ground round his feet, grab his legs and go down with him. */
function drawGrabbingHands(ctx, view, s, sink) {
  const rise = ease(clamp01(s / 0.3));
  const grip = clamp01((s - 0.3) / 0.15);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const ground = project(view, STANCE.x + Math.sin(a) * 0.32, 0, STANCE.z + Math.cos(a) * 0.22);
    if (!ground) continue;
    const sc = ground.scale;
    const height = (0.75 * rise - sink * 0.6) * (0.85 + hash(i) * 0.3);
    if (height <= 0) continue;
    const lean = (STANCE.x - (STANCE.x + Math.sin(a) * 0.32)) * 0.6 * grip; // the hands close in on his legs
    ctx.fillStyle = COL.clayHand;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, sc * 0.14, sc * 0.04, 0, 0, Math.PI * 2); // broken earth round the wrist
    ctx.fill();
    ctx.save();
    ctx.translate(ground.x, ground.y);
    ctx.rotate(lean);
    ctx.fillRect(-sc * 0.045, -sc * height, sc * 0.09, sc * height);
    for (let f = 0; f < 4; f++) {
      const spread = (f - 1.5) * 0.035 * (1 - grip * 0.6);
      ctx.save();
      ctx.translate(sc * spread, -sc * height);
      ctx.rotate((f - 1.5) * 0.25 * (1 - grip) + grip * 0.9);
      ctx.fillRect(-sc * 0.012, -sc * 0.13, sc * 0.024, sc * 0.13);
      ctx.restore();
    }
    ctx.restore();
  }
  // dust thrown up as he goes down
  if (s > 0.4 && s < 1.6) {
    for (let i = 0; i < 18; i++) {
      const k = (s - 0.4) / 1.2;
      const p = project(view, STANCE.x + (hash(i + 3) - 0.5) * 1.2 * k, k * 0.8 * hash(i + 9), STANCE.z + (hash(i + 5) - 0.5) * 0.6);
      if (!p) continue;
      ctx.fillStyle = `${COL.ash}${0.5 * (1 - k)})`;
      ctx.fillRect(p.x, p.y, Math.max(1.5, p.scale * 0.04), Math.max(1.5, p.scale * 0.04));
    }
  }
}

/** Dark strands reaching down out of the night, wrapped round him as he is lifted. */
function drawTendrils(ctx, view, s, lift, t) {
  const body = project(view, STANCE.x, lift + 1.2, STANCE.z);
  if (!body) return;
  ctx.strokeStyle = COL.ghostHair;
  ctx.lineCap = 'round';
  const reach = ease(clamp01(s / 0.3));
  for (let i = 0; i < 7; i++) {
    const top = { x: body.x + (i - 3) * body.scale * 0.5, y: -20 };
    const end = { x: body.x + (i - 3) * body.scale * 0.06, y: body.y + (hash(i) - 0.5) * body.scale * 0.8 };
    ctx.lineWidth = Math.max(1.5, body.scale * 0.05);
    ctx.globalAlpha = 0.85 * reach;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo(top.x + Math.sin(t * 5 + i) * body.scale * 0.4, (top.y + end.y) / 2, top.x + (end.x - top.x) * reach, top.y + (end.y - top.y) * reach);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** His ash, falling and drifting away as he crumbles. */
function drawAshDust(ctx, view, s) {
  const k = clamp01((s - 1.45) / 0.8);
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < 60; i++) {
    const startY = 0.1 + hash(i) * 1.7;
    if (startY < 1.8 * (1 - k * 1.1)) continue; // a grain only falls once the crumbling reaches it
    const fallen = Math.min(startY, (k - (1 - startY / 1.8)) * 3);
    const p = project(view, STANCE.x + (hash(i + 7) - 0.4) * 0.5 + fallen * 0.3, startY - fallen, STANCE.z + (hash(i + 2) - 0.5) * 0.3);
    if (!p) continue;
    const size = Math.max(1.2, p.scale * 0.03);
    ctx.fillStyle = `${COL.ashDust}${0.8 * (1 - k)})`;
    ctx.fillRect(p.x, p.y, size, size);
  }
}

/** A ghost rushes out of the far end straight into the camera, and everything goes black. */
function drawSwoop(ctx, view, s, look) {
  const { width, height } = view;
  if (s >= 0.2 && s < 0.65) {
    const k = (s - 0.2) / 0.45;
    const R = height * 0.03 * Math.pow(60, k); // grows fast: from far away to bigger than the screen
    ctx.save();
    ctx.translate(width / 2 + (1 - k) * width * 0.02, height * (0.42 + 0.12 * k));
    drawGhostFace(ctx, R, look, s, { mouth: k, anger: true });
    ctx.restore();
  }
  if (s >= 0.6) fillScreen(ctx, view, `${COL.vignette}${s < 1.0 ? 1 : clamp01(1 - (s - 1.0) / 0.6)})`);
}

/** The fires go out: in the dark, pairs of glowing eyes close in on him from all round. */
function drawDarkEyes(ctx, view, s, t) {
  const dark = s < 0.15 ? s / 0.15 : s < 1.25 ? 1 : clamp01(1 - (s - 1.25) / 0.2);
  if (dark <= 0) return;
  fillScreen(ctx, view, `${COL.vignette}${0.78 * dark})`);
  const k = ease(clamp01((s - 0.25) / 0.95));
  // two pairs for each ghost, spread across the dark in front of him, coming closer
  [...BOWLERS, ...BOWLERS].forEach((bowler, i) => {
    const across = (i / 9 - 0.5) * 2; // -1 .. 1, left to right
    const distance = 24 - 21 * k + hash(i) * 4;
    const p = project(view, STANCE.x + across * (2 + distance * 0.45), 1.2 + hash(i + 3) * 1.2, STANCE.z + distance);
    if (!p) return;
    const blink = Math.sin(t * 3 + i * 2) > 0.96 ? 0.1 : 1;
    ctx.globalAlpha = dark * blink * clamp01((s - 0.25) / 0.2);
    ctx.fillStyle = bowler.look.eyes;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(p.x + side * p.scale * 0.07, p.y, Math.max(2.5, p.scale * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

// ---------- the finale ----------

/** Where each of the five ghosts is: out of the fires to a ring round him, spinning; the bowler of the last
 *  over (the eater) leaves the ring for the spot behind him. */
function finaleGhosts(s, match) {
  const gather = ease(clamp01(s / FINALE.gathered));
  const eaterId = match.innings.bowling.bowler.id;
  return BOWLERS.map((bowler, i) => {
    const from = { x: Math.sin((-34 + i * 17) * (Math.PI / 180)) * 58, z: 10 + Math.cos((-34 + i * 17) * (Math.PI / 180)) * 58 };
    const a = (i / BOWLERS.length) * Math.PI * 2 + s * CIRCLE.spin;
    const ring = { x: STANCE.x + Math.sin(a) * CIRCLE.radius, z: CIRCLE.centreZ + Math.cos(a) * CIRCLE.radius };
    let x = from.x + (ring.x - from.x) * gather;
    let z = from.z + (ring.z - from.z) * gather;
    let rise = 0;
    const isEater = bowler.id === eaterId;
    if (isEater) {
      const go = ease(clamp01((s - FINALE.open) / 0.5));
      x += (EATER_SPOT.x - x) * go;
      z += (EATER_SPOT.z - z) * go;
      rise = EATER_SPOT.rise * go;
    }
    const fade = 1 - clamp01((s - FINALE.dark[0]) / (FINALE.dark[1] - FINALE.dark[0]));
    return { look: bowler.look, isEater, fade, place: { x, z, rise, stride: 0, arm: 0, isFloating: true } };
  });
}

function drawFinaleGhost(ctx, view, ghost, s, t) {
  if (ghost.fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = ghost.fade;
  drawGhost(ctx, view, ghost.place, ghost.look, t);
  ctx.restore();
}

/** How wide the eater's jaws are (metres): opening, snapping shut on the head, chewing, then gone. */
function jawGap(s) {
  if (s < FINALE.open || s > 3.5) return null;
  if (s < 2.6) return 0.55 * ease((s - FINALE.open) / 0.6);
  if (s < FINALE.bite) return 0.55 * (1 - (s - 2.6) / (FINALE.bite - 2.6));
  return 0.04 + Math.abs(Math.sin((s - FINALE.bite) * 18)) * 0.06; // chewing
}

function headPoint(view) {
  return project(view, STANCE.x + HEAD.x, HEAD.y, STANCE.z + 0.05);
}

/** The inside of the mouth, behind his head. */
function drawMouth(ctx, view, s) {
  const gap = jawGap(s);
  const head = headPoint(view);
  if (gap === null || !head) return;
  ctx.fillStyle = COL.mouth;
  ctx.beginPath();
  ctx.ellipse(head.x, head.y, head.scale * 0.32, head.scale * (gap / 2 + 0.06), 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Two rows of long teeth, in front of his head, closing on it. */
function drawTeeth(ctx, view, s) {
  const gap = jawGap(s);
  const head = headPoint(view);
  if (gap === null || !head) return;
  const sc = head.scale;
  const fade = 1 - clamp01((s - 3.2) / 0.3);
  ctx.globalAlpha = fade;
  for (const side of [-1, 1]) {
    const y = head.y + side * sc * (gap / 2);
    ctx.fillStyle = COL.teeth;
    for (let i = 0; i < 9; i++) {
      const x = head.x + (i - 4) * sc * 0.07;
      const long = sc * (0.09 + hash(i + (side > 0 ? 20 : 0)) * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - sc * 0.03, y);
      ctx.lineTo(x + sc * 0.03, y);
      ctx.lineTo(x, y - side * long);
      ctx.closePath();
      ctx.fill();
    }
    if (s > FINALE.bite) {
      // blood running out of the closed mouth
      ctx.fillStyle = COL.gore;
      for (let i = 0; i < 5; i++) {
        const len = sc * 0.3 * clamp01((s - FINALE.bite) / 0.5) * hash(i + 40);
        ctx.fillRect(head.x + (i - 2) * sc * 0.1, head.y + sc * (gap / 2), Math.max(1, sc * 0.02), len);
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** Blood out of his neck once the head is gone: a spray of drops arcing out and falling. */
function drawBloodSpray(ctx, view, s) {
  const since = s - FINALE.bite;
  if (since < 0 || since > 1.2) return;
  for (let i = 0; i < 46; i++) {
    const born = hash(i) * 0.5;
    const age = since - born;
    if (age < 0) continue;
    const vx = (hash(i + 11) - 0.5) * 2.4;
    const vy = 1.5 + hash(i + 23) * 2.8;
    const vz = (hash(i + 37) - 0.5) * 1.4;
    const y = NECK.y + vy * age - 4.9 * age * age;
    if (y < 0) continue;
    const p = project(view, NECK.x + vx * age, y, NECK.z + vz * age);
    if (!p) continue;
    const size = Math.max(1.5, p.scale * (0.02 + hash(i + 5) * 0.03));
    ctx.fillStyle = i % 3 ? COL.gore : COL.goreBright;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A pool of blood spreading on the ground under him. */
function drawBloodPool(ctx, view, s) {
  const grow = ease(clamp01((s - FINALE.bite - 0.2) / 1.3));
  if (grow <= 0) return;
  const centre = project(view, STANCE.x - 0.3, 0, STANCE.z + 0.1);
  const back = project(view, STANCE.x - 0.3, 0, STANCE.z + 0.1 + 0.6 * grow);
  if (!centre || !back) return;
  ctx.fillStyle = COL.gore;
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, centre.scale * 0.8 * grow, Math.max(1, centre.y - back.y), 0, 0, Math.PI * 2);
  ctx.fill();
}

/** His helmet drops out of the jaws, bounces once and rolls away. */
function drawHelmet(ctx, view, s) {
  const since = s - FINALE.bite;
  if (since < 0) return;
  const drop = Math.min(since, 0.55);
  const y = Math.max(0.12, HEAD.y - 4.9 * drop * drop * 1.1);
  const bounce = since > 0.55 ? Math.max(0, Math.sin(((since - 0.55) / 0.3) * Math.PI) * 0.15 * (since < 0.85 ? 1 : 0)) : 0;
  const roll = Math.max(0, since - 0.5);
  const p = project(view, STANCE.x + HEAD.x + 0.3 * drop + 0.9 * Math.min(roll, 1), y + bounce, STANCE.z - 0.3 - 0.4 * Math.min(roll, 1));
  if (!p) return;
  const r = p.scale * 0.14;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(since * 5);
  ctx.fillStyle = COL.helmet;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COL.grill;
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.1, 0.2, 1.5);
  ctx.stroke();
  ctx.fillStyle = COL.gore;
  ctx.beginPath();
  ctx.ellipse(-r * 0.2, r * 0.75, r * 0.5, r * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- faces at the screen ----------

/** A ghost face lunging at the camera with a red flash and a hard shake (as in the site's other horror games):
 *  small to too big in a blink, a slow push in while it holds, then it sinks into the dark. */
function drawLunge(ctx, view, s, look, { anger = false, bloody = false, hold, end, words = null }) {
  const { width: w, height: h } = view;
  if (s > end) {
    if (bloody) fillScreen(ctx, view, `${COL.vignette}0.9)`);
    return;
  }
  const fade = s < hold ? 1 : 1 - (s - hold) / (end - hold);
  fillScreen(ctx, view, `${COL.vignette}${0.4 + 0.55 * clamp01(s / 0.05)})`);
  const lunge = 0.14;
  let scale;
  if (s < lunge) scale = 0.3 + 0.9 * (1 - (1 - s / lunge) ** 3);
  else if (s < lunge + 0.16) scale = 1.2 - 0.2 * ((s - lunge) / 0.16);
  else scale = 1 + (s - lunge - 0.16) * 0.09;
  const amp = Math.min(w, h) * 0.035 * (s < 0.6 ? 1 : Math.max(0.15, 1 - (s - 0.6) * 1.6));
  const R = Math.min(w * (h > w ? 0.62 : 0.44), h * 0.6) * scale;
  ctx.save();
  ctx.translate(w / 2 + (Math.random() * 2 - 1) * amp, h * 0.5 + (Math.random() * 2 - 1) * amp);
  ctx.rotate((Math.random() * 2 - 1) * 0.02);
  drawGhostFace(ctx, R, look, s, { mouth: 0.6 + 0.4 * Math.abs(Math.sin(s * 9)), anger, bloody });
  ctx.restore();
  if (fade < 1) fillScreen(ctx, view, `${COL.vignette}${0.85 * (1 - fade)})`);
  const flash = 0.7 * Math.exp(-s / 0.09) + 0.3 * Math.exp(-Math.abs(s - 0.42) / 0.04);
  if (flash > 0.01) fillScreen(ctx, view, `${COL.flashRed}${Math.min(0.8, flash) * fade})`);
  if (words) {
    ctx.globalAlpha = fade * clamp01((s - 0.2) / 0.15);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = Math.round(Math.min(w, h) * 0.075);
    ctx.font = `800 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillStyle = COL.textShadow;
    ctx.fillText(words, w / 2 + size * 0.05, h * 0.9 + size * 0.06);
    ctx.fillStyle = COL.blood;
    ctx.fillText(words, w / 2, h * 0.9);
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'top';
  }
}

/** A ghost's face, centred at (0, 0), R = half its height: pale and long, hollow eyes burning in its colour, long
 *  black hair, a mouth that opens too wide. mouth 0..1; anger = brows down; bloody = after the bite. */
function drawGhostFace(ctx, R, look, s, { mouth = 0.5, anger = false, bloody = false }) {
  // hair behind the head, falling far below it
  ctx.fillStyle = COL.ghostHair;
  ctx.beginPath();
  ctx.ellipse(0, R * 0.25, R * 0.95, R * 1.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // the face
  const skin = ctx.createRadialGradient(0, -R * 0.2, R * 0.1, 0, 0, R * 1.05);
  skin.addColorStop(0, COL.ghost);
  skin.addColorStop(1, COL.ghostDark);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 0.62, R * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  // hollow eyes, with a glow at the bottom of each
  const flicker = 0.8 + 0.2 * Math.sin(s * 41) * Math.sin(s * 17);
  for (const side of [-1, 1]) {
    ctx.fillStyle = COL.ghostHollow;
    ctx.beginPath();
    ctx.ellipse(side * R * 0.24, -R * 0.2, R * 0.15, R * 0.2, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(side * R * 0.24, -R * 0.17, 0, side * R * 0.24, -R * 0.17, R * 0.22);
    glow.addColorStop(0, look.eyes);
    glow.addColorStop(1, `${COL.vignette}0)`);
    ctx.globalAlpha = 0.6 * flicker;
    ctx.fillStyle = glow;
    ctx.fillRect(side * R * 0.24 - R * 0.22, -R * 0.39, R * 0.44, R * 0.44);
    ctx.globalAlpha = flicker;
    ctx.fillStyle = look.eyes;
    ctx.beginPath();
    ctx.arc(side * R * 0.24, -R * 0.17, R * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (anger) {
      // brows driven down towards the nose
      ctx.strokeStyle = COL.ghostHollow;
      ctx.lineWidth = R * 0.05;
      ctx.beginPath();
      ctx.moveTo(side * R * 0.42, -R * 0.46);
      ctx.lineTo(side * R * 0.08, -R * 0.3);
      ctx.stroke();
    }
  }
  // cracks in the skin
  ctx.strokeStyle = COL.ghostDark;
  ctx.lineWidth = R * 0.012;
  ctx.beginPath();
  ctx.moveTo(R * 0.35, -R * 0.75);
  ctx.lineTo(R * 0.28, -R * 0.55);
  ctx.lineTo(R * 0.4, -R * 0.45);
  ctx.moveTo(-R * 0.5, R * 0.2);
  ctx.lineTo(-R * 0.38, R * 0.32);
  ctx.stroke();
  // the mouth, stretched far too wide, with uneven teeth
  const mw = R * (0.18 + 0.16 * mouth);
  const mh = R * (0.12 + 0.42 * mouth);
  const my = R * 0.45;
  ctx.fillStyle = COL.mouth;
  ctx.beginPath();
  ctx.ellipse(0, my, mw, mh, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COL.teeth;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = -mw * 0.8 + (i / 6) * mw * 1.6;
      const edge = my + side * mh * Math.sqrt(Math.max(0, 1 - (x / mw) ** 2)) * 0.92;
      const long = R * (0.06 + hash(i + (side > 0 ? 9 : 0)) * 0.07);
      ctx.beginPath();
      ctx.moveTo(x - R * 0.025, edge);
      ctx.lineTo(x + R * 0.025, edge);
      ctx.lineTo(x, edge - side * long);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (bloody) {
    ctx.fillStyle = COL.gore;
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * R * 0.08;
      const len = R * (0.15 + hash(i + 50) * 0.35) * clamp01(s / 0.6 + 0.3);
      ctx.fillRect(x - R * 0.015, my + mh * 0.7, R * 0.03, len);
      ctx.beginPath();
      ctx.arc(x, my + mh * 0.7 + len, R * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // strands of hair hanging over the sides of the face
  ctx.strokeStyle = COL.ghostHair;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * R * (0.32 + hash(i) * 0.3);
    ctx.lineWidth = R * (0.03 + hash(i + 3) * 0.03);
    ctx.beginPath();
    ctx.moveTo(side * R * 0.15, -R * 0.95);
    ctx.quadraticCurveTo(x * 1.25, -R * 0.2, x + Math.sin(s * 3 + i) * R * 0.03, R * (0.6 + hash(i + 8) * 0.6));
    ctx.stroke();
  }
}

function fillScreen(ctx, view, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, view.width, view.height);
}
