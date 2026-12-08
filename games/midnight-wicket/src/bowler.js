// The ghost bowler: waits at the top of his run, runs in at the camera, wheels his arm over at the release and
// follows through, then drifts back. Drawing only (where he is comes from the innings' phase and clock).
// Each ghost has his own robe colour, eye colour and height (bowlers.js).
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
  const place = placeOf(innings);
  const look = innings.bowling.bowler.look;
  const hover = place.isFloating ? 0.12 + Math.sin(t * 2.2) * 0.05 : 0;
  const feet = project(view, place.x, hover, place.z);
  if (!feet) return;
  ctx.save();
  ctx.translate(feet.x, feet.y);
  ctx.scale(feet.scale * look.height, feet.scale * look.height); // 1 unit = 1 metre (of a normal ghost) from here on
  const glow = ctx.createRadialGradient(0, -1.1, 0, 0, -1.1, 1.5);
  glow.addColorStop(0, `${COL.ghostGlow}0.22)`);
  glow.addColorStop(1, `${COL.ghostGlow}0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(-1.5, -2.6, 3, 3);
  drawLegs(ctx, place.stride);
  drawBody(ctx, t, look);
  drawArms(ctx, place.arm, place.stride, look);
  drawHead(ctx, t, look);
  ctx.restore();
}

function drawLegs(ctx, stride) {
  const swingA = Math.sin(stride) * 0.35;
  ctx.strokeStyle = COL.ghostDark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.13;
  for (const [side, phase] of [[-0.09, swingA], [0.09, -swingA]]) {
    ctx.beginPath();
    ctx.moveTo(side, -0.95);
    ctx.lineTo(side + phase * 0.25, -0.45);
    ctx.lineTo(side + phase * 0.12, -0.02 - Math.max(0, phase) * 0.12);
    ctx.stroke();
  }
}

function drawBody(ctx, t, look) {
  // a torn shirt hanging off him, the rags at the hem stirring
  ctx.fillStyle = look.robe;
  ctx.beginPath();
  ctx.moveTo(-0.24, -1.55);
  ctx.lineTo(0.24, -1.55);
  ctx.lineTo(0.27, -0.95);
  for (let i = 0; i <= 6; i++) {
    const x = 0.27 - (i / 6) * 0.54;
    ctx.lineTo(x, -0.9 + (i % 2) * 0.09 + Math.sin(t * 4 + i) * 0.02);
  }
  ctx.lineTo(-0.27, -0.95);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COL.ghostRag;
  ctx.fillRect(-0.05, -1.5, 0.1, 0.5);
}

function drawArms(ctx, arm, stride, look) {
  // the bowling arm (his right, screen left) wheels over the top at the release; the other arm leads
  const bowling = arm > 0 ? -Math.PI / 2 - arm * Math.PI : Math.PI / 2 + Math.sin(stride) * 0.4;
  const leading = arm > 0 ? -Math.PI / 2 + 0.3 - arm * 1.2 : Math.PI / 2 - Math.sin(stride) * 0.4;
  ctx.strokeStyle = look.robe;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.1;
  for (const [x, angle] of [[-0.24, bowling], [0.24, leading]]) {
    ctx.beginPath();
    ctx.moveTo(x, -1.5);
    ctx.lineTo(x + Math.cos(angle) * 0.68, -1.5 + Math.sin(angle) * 0.68);
    ctx.stroke();
  }
}

function drawHead(ctx, t, look) {
  ctx.fillStyle = COL.ghost;
  ctx.beginPath();
  ctx.ellipse(0, -1.74, 0.13, 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  // hollow eye sockets with a red glow that flickers
  const flicker = 0.75 + Math.sin(t * 13) * 0.15 + Math.sin(t * 7.3) * 0.1;
  ctx.fillStyle = '#050505';
  for (const x of [-0.05, 0.05]) {
    ctx.beginPath();
    ctx.ellipse(x, -1.76, 0.035, 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = flicker;
  ctx.fillStyle = look.eyes;
  for (const x of [-0.05, 0.05]) {
    ctx.beginPath();
    ctx.arc(x, -1.755, 0.017, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
