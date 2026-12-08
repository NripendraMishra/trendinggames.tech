// The batsman, seen from behind and a little to the leg side: a right-hander in his stance, side-on, chest to the
// off side (screen right), head turned down the pitch to the bowler. Drawing only.
import { COL } from './theme.js';
import { project } from './view.js';

// where he stands: just in front of his stumps, on the leg side of middle stump
export const STANCE = { x: -0.45, z: 1.0 };
const TAP_EVERY = 2.6; // seconds between bat taps while he waits
const SWING_TIME = 0.42; // the whole swing; the bat meets the ball about a quarter of the way through

/** The batsman. t = seconds (breathing, bat tap); swingClock = seconds since the tap, or null when not swinging. */
export function drawBatsman(ctx, view, t, swingClock) {
  const feet = project(view, STANCE.x, 0, STANCE.z);
  if (!feet) return;
  drawShadows(ctx, feet);
  ctx.save();
  ctx.translate(feet.x, feet.y);
  ctx.scale(feet.scale, feet.scale); // from here on, 1 unit = 1 metre, y grows downwards
  const breath = Math.sin(t * 2.1) * 0.008;
  const pose = poseOf(t, swingClock);
  drawLeg(ctx, -0.02, -0.05, true); // front leg, further away, partly hidden
  drawLeg(ctx, -0.12, 0, false); // back leg, nearest the camera
  drawBat(ctx, pose);
  drawBody(ctx, breath);
  drawHead(ctx, breath);
  drawArms(ctx, breath, pose);
  ctx.restore();
}

/** Where his hands are and the bat's angle (0 = hanging straight down, negative = swung towards the off side). */
function poseOf(t, swingClock) {
  if (swingClock !== null) {
    const k = Math.min(1, swingClock / SWING_TIME);
    const ease = 1 - Math.pow(1 - k, 3);
    // the bat sweeps down-and-through and finishes high over the front shoulder
    return { x: 0.2 + ease * 0.08, y: -0.92 - ease * 0.55, angle: -0.12 - ease * 2.9 };
  }
  const tapK = (t % TAP_EVERY) / TAP_EVERY;
  const tap = tapK > 0.85 ? Math.sin(((tapK - 0.85) / 0.15) * Math.PI) * 0.05 : 0;
  return { x: 0.2, y: -0.92 - tap, angle: -0.12 };
}

/** Several faint shadows, one per floodlight, fanning out from his feet. */
function drawShadows(ctx, feet) {
  ctx.fillStyle = COL.shadow;
  for (const lean of [-0.5, 0.45, 0]) {
    ctx.beginPath();
    ctx.ellipse(feet.x + lean * feet.scale * 0.5, feet.y + feet.scale * 0.03, feet.scale * 0.42, feet.scale * 0.07, lean * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLeg(ctx, x, y, isFar) {
  const pad = isFar ? COL.padDark : COL.pad;
  // shoe
  ctx.fillStyle = isFar ? COL.padDark : COL.shoe;
  roundRect(ctx, x - 0.02, y - 0.07, 0.17, 0.07, 0.03);
  // thigh (trousers) from the hip down to the knee roll
  ctx.fillStyle = isFar ? COL.trousersDark : COL.trousers;
  ctx.beginPath();
  ctx.moveTo(x + 0.01, y - 0.55);
  ctx.lineTo(x + 0.13, y - 0.55);
  ctx.lineTo(x + 0.12, y - 0.95);
  ctx.lineTo(x - 0.03, y - 0.95);
  ctx.closePath();
  ctx.fill();
  // pad from the ankle to above the knee, with its ribs
  ctx.fillStyle = pad;
  roundRect(ctx, x - 0.01, y - 0.62, 0.15, 0.56, 0.05);
  ctx.strokeStyle = COL.padDark;
  ctx.lineWidth = 0.012;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 0.01 + i * 0.03, y - 0.58);
    ctx.lineTo(x + 0.01 + i * 0.03, y - 0.12);
    ctx.stroke();
  }
}

function drawBody(ctx, breath) {
  // a slight crouch: hips over the feet, shoulders forward towards the off side
  ctx.fillStyle = COL.shirt;
  ctx.beginPath();
  ctx.moveTo(-0.16, -0.95);
  ctx.lineTo(0.16, -0.95);
  ctx.quadraticCurveTo(0.24, -1.2, 0.2, -1.44 - breath);
  ctx.lineTo(-0.1, -1.46 - breath);
  ctx.quadraticCurveTo(-0.22, -1.2, -0.16, -0.95);
  ctx.closePath();
  ctx.fill();
  // the shade down his back, and the number on it
  ctx.fillStyle = COL.shirtDark;
  ctx.beginPath();
  ctx.moveTo(-0.16, -0.95);
  ctx.lineTo(-0.06, -0.95);
  ctx.quadraticCurveTo(-0.13, -1.2, -0.04, -1.45 - breath);
  ctx.lineTo(-0.1, -1.46 - breath);
  ctx.quadraticCurveTo(-0.22, -1.2, -0.16, -0.95);
  ctx.fill();
}

function drawHead(ctx, breath) {
  const cx = 0.05;
  const cy = -1.6 - breath;
  ctx.fillStyle = COL.skin;
  ctx.fillRect(cx - 0.05, cy + 0.06, 0.1, 0.1); // neck
  // the back of the helmet (he is looking down the pitch, away from us), the grill sticking out on both sides
  ctx.strokeStyle = COL.grill;
  ctx.lineWidth = 0.018;
  ctx.beginPath();
  ctx.moveTo(cx - 0.14, cy + 0.02);
  ctx.lineTo(cx - 0.12, cy + 0.12);
  ctx.moveTo(cx + 0.14, cy + 0.02);
  ctx.lineTo(cx + 0.12, cy + 0.12);
  ctx.stroke();
  ctx.fillStyle = COL.helmet;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 0.13, 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COL.helmetDark;
  roundRect(ctx, cx - 0.12, cy + 0.04, 0.24, 0.06, 0.02); // neck guard
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.ellipse(cx - 0.04, cy - 0.06, 0.05, 0.035, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawArms(ctx, breath, pose) {
  // both arms come from the shoulders to the hands on the bat handle (at his front hip in the stance)
  const hands = { x: pose.x, y: pose.y };
  ctx.strokeStyle = COL.shirt;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.09;
  ctx.beginPath();
  ctx.moveTo(0.14, -1.4 - breath);
  ctx.quadraticCurveTo(0.28, -1.2, hands.x, hands.y);
  ctx.stroke();
  ctx.strokeStyle = COL.shirtDark;
  ctx.beginPath();
  ctx.moveTo(-0.06, -1.41 - breath);
  ctx.quadraticCurveTo(0.04, -1.12, hands.x - 0.02, hands.y + 0.02);
  ctx.stroke();
  ctx.fillStyle = COL.glove;
  ctx.beginPath();
  ctx.ellipse(hands.x, hands.y, 0.06, 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBat(ctx, pose) {
  // the handle in the hands, the blade below it (resting by the back foot in the stance)
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  ctx.fillStyle = COL.batGrip;
  ctx.fillRect(-0.015, 0, 0.03, 0.26);
  ctx.fillStyle = COL.bat;
  roundRect(ctx, -0.055, 0.26, 0.11, 0.58, 0.025);
  ctx.fillStyle = COL.batDark;
  ctx.fillRect(0.02, 0.28, 0.035, 0.54);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
