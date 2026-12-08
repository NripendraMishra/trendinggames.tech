// The ghost bowler: waits at the top of his run, runs in at the camera, wheels his arm over at the release and
// follows through, then drifts back. Drawing only (where he is comes from the innings' phase and clock).
// Each ghost has his own robe colour, eye colour and height (bowlers.js). drawGhost draws any ghost anywhere.
import { COL } from './theme.js';
import { project } from './view.js';
import { RUNUP_TIME, AFTER_TIME, RUNUP_START_Z, RELEASE } from './sim.js';

const START_X = -1.3;
const FOLLOW_THROUGH = { time: 0.7, distance: 3.2, sideStep: -0.9 };

/** Where the bowler stands and how far through his action he is (arm: 0 = down, 1 = ball released). */
function placeOf(innings) {
  const { phase, t } = innings;
  if (phase === 'runup') {
    const k = t / RUNUP_TIME;
    const eased = k * (0.6 + 0.4 * k); // he speeds up into the crease
    return { x: START_X + (RELEASE.x - START_X) * eased, z: RUNUP_START_Z + (RELEASE.z - RUNUP_START_Z) * eased, stride: t * 9, arm: Math.max(0, (k - 0.78) / 0.22) };
  }
  if (phase === 'flight') {
    const k = Math.min(1, t / FOLLOW_THROUGH.time);
    const ease = 1 - (1 - k) * (1 - k);
    return { x: RELEASE.x + FOLLOW_THROUGH.sideStep * ease, z: RELEASE.z - FOLLOW_THROUGH.distance * ease, stride: 13.5 + t * 7 * (1 - k), arm: 1 + k };
  }
  if (phase === 'after') {
    // drifting back to his mark, floating rather than walking
    const k = Math.min(1, t / AFTER_TIME);
    const fromX = RELEASE.x + FOLLOW_THROUGH.sideStep;
    const fromZ = RELEASE.z - FOLLOW_THROUGH.distance;
    return { x: fromX + (START_X - fromX) * k, z: fromZ + (RUNUP_START_Z - fromZ) * k, stride: 0, arm: 0, isFloating: true };
  }
  return { x: START_X, z: RUNUP_START_Z, stride: 0, arm: 0, isFloating: true };
}

/** The bowler, drawn where the innings says he is. t = seconds (the hover sway). */
export function drawBowler(ctx, view, innings, t) {
  drawGhost(ctx, view, placeOf(innings), innings.bowling.bowler.look, t);
}

/** A ghost at place = { x, z, stride, arm, isFloating, rise? (metres up) } with look = { robe, eyes, height }.
 *  Also used for the five ghosts of the finale (scare-draw.js). */
export function drawGhost(ctx, view, place, look, t) {
  const hover = (place.rise ?? 0) + (place.isFloating ? 0.12 + Math.sin(t * 2.2 + place.x) * 0.05 : 0.04);
  const feet = project(view, place.x, hover, place.z);
  if (!feet) return;
  ctx.save();
  ctx.translate(feet.x, feet.y);
  ctx.scale(feet.scale * look.height, feet.scale * look.height); // 1 unit = 1 metre (of a normal ghost) from here on
  const glow = ctx.createRadialGradient(0, -1.1, 0, 0, -1.1, 1.6);
  glow.addColorStop(0, `${COL.ghostGlow}0.2)`);
  glow.addColorStop(1, `${COL.ghostGlow}0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(-1.6, -2.7, 3.2, 3.2);
  // a ghost: you can half see through him, and he is never quite steady
  ctx.globalAlpha = 0.78 + Math.sin(t * 5.3) * 0.06 + Math.sin(t * 11.1) * 0.04;
  drawTail(ctx, t, place.stride, look);
  drawShroud(ctx, t, look);
  drawArms(ctx, place.arm, place.stride, look);
  drawHead(ctx, t, look);
  ctx.restore();
}

/** No feet: the shroud thins into wisps of smoke that trail to the ground and stream back as he comes in. */
function drawTail(ctx, t, stride, look) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const x = -0.12 + i * 0.12;
    const wave = Math.sin(t * 3 + i * 2 + stride * 0.5) * 0.08;
    const fade = ctx.createLinearGradient(0, -0.6, 0, 0);
    fade.addColorStop(0, look.robe);
    fade.addColorStop(1, `${COL.vignette}0)`);
    ctx.strokeStyle = fade;
    ctx.lineWidth = 0.12 - i * 0.015;
    ctx.beginPath();
    ctx.moveTo(x, -0.6);
    ctx.quadraticCurveTo(x + wave, -0.3, x - wave * 1.5, 0);
    ctx.stroke();
  }
}

function drawShroud(ctx, t, look) {
  // a long torn shroud (kafan) from the shoulders to the knees, its ragged hem stirring
  ctx.fillStyle = look.robe;
  ctx.beginPath();
  ctx.moveTo(-0.22, -1.6);
  ctx.lineTo(0.22, -1.6);
  ctx.lineTo(0.32, -0.62);
  for (let i = 0; i <= 8; i++) {
    const x = 0.32 - (i / 8) * 0.64;
    ctx.lineTo(x, -0.6 + (i % 2) * 0.14 + Math.sin(t * 4 + i) * 0.03);
  }
  ctx.lineTo(-0.32, -0.62);
  ctx.closePath();
  ctx.fill();
  // folds
  ctx.strokeStyle = COL.ghostDark;
  ctx.lineWidth = 0.02;
  for (const x of [-0.1, 0.06]) {
    ctx.beginPath();
    ctx.moveTo(x, -1.45);
    ctx.lineTo(x * 1.6 + Math.sin(t * 2 + x * 9) * 0.02, -0.7);
    ctx.stroke();
  }
}

function drawArms(ctx, arm, stride, look) {
  // the bowling arm (his right, screen left) wheels over the top at the release; the other arm leads
  const bowling = arm > 0 ? -Math.PI / 2 - arm * Math.PI : Math.PI / 2 + Math.sin(stride) * 0.4;
  const leading = arm > 0 ? -Math.PI / 2 + 0.3 - arm * 1.2 : Math.PI / 2 - Math.sin(stride) * 0.4;
  ctx.lineCap = 'round';
  for (const [x, angle] of [[-0.22, bowling], [0.22, leading]]) {
    const hand = { x: x + Math.cos(angle) * 0.7, y: -1.5 + Math.sin(angle) * 0.7 };
    ctx.strokeStyle = look.robe;
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    ctx.moveTo(x, -1.5);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();
    // long thin fingers
    ctx.strokeStyle = COL.ghost;
    ctx.lineWidth = 0.025;
    for (const spread of [-0.3, 0, 0.3]) {
      ctx.beginPath();
      ctx.moveTo(hand.x, hand.y);
      ctx.lineTo(hand.x + Math.cos(angle + spread) * 0.13, hand.y + Math.sin(angle + spread) * 0.13);
      ctx.stroke();
    }
  }
}

function drawHead(ctx, t, look) {
  ctx.fillStyle = COL.ghost;
  ctx.beginPath();
  ctx.ellipse(0, -1.76, 0.12, 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  // hollow eye sockets with a glow that flickers
  const flicker = 0.75 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.1;
  ctx.fillStyle = COL.ghostHollow;
  for (const x of [-0.045, 0.045]) {
    ctx.beginPath();
    ctx.ellipse(x, -1.78, 0.034, 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const eyes = ctx.createRadialGradient(0, -1.775, 0, 0, -1.775, 0.16);
  eyes.addColorStop(0, look.eyes);
  eyes.addColorStop(1, `${COL.vignette}0)`);
  ctx.globalAlpha = 0.35 * flicker;
  ctx.fillStyle = eyes;
  ctx.fillRect(-0.16, -1.94, 0.32, 0.32);
  ctx.globalAlpha = flicker;
  ctx.fillStyle = look.eyes;
  for (const x of [-0.045, 0.045]) {
    ctx.beginPath();
    ctx.arc(x, -1.775, 0.018, 0, Math.PI * 2);
    ctx.fill();
  }
  // long black hair falling over both sides of the face, moving in the wind
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = COL.ghostHair;
  ctx.lineWidth = 0.035;
  for (let i = 0; i < 7; i++) {
    const x = -0.13 + (i / 6) * 0.26;
    if (Math.abs(x) < 0.07) continue; // the face stays open
    const blow = Math.sin(t * 2.4 + i) * 0.04;
    ctx.beginPath();
    ctx.moveTo(x * 0.6, -1.9);
    ctx.quadraticCurveTo(x * 1.3, -1.7, x * 1.2 + blow, -1.32 - (i % 2) * 0.08);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
