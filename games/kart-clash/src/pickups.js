// Drawing for the power-ups: item boxes, oil slicks, shield bubbles and the item icons (also used by the HUD).
import { COL } from './theme.js';
import { P } from './sim.js';

const TAU = Math.PI * 2;

/** Item boxes: a spinning, bobbing "?" cube; a faint ring while it grows back. */
export function drawBoxes(ctx, world, t) {
  const s0 = P.boxR * 1.5;
  for (let i = 0; i < world.boxes.length; i++) {
    const b = world.boxes[i];
    if (b.t > 0.6) {
      ctx.strokeStyle = COL.boxGhost;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, s0 * 0.7, t * 0.8, t * 0.8 + TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    const grow = b.t > 0 ? 1 - b.t / 0.6 : 1;
    const s = s0 * grow * (1 + 0.06 * Math.sin(t * 4 + i));
    const rot = t * 1.2 + i;
    // shadow
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.ellipse(b.x + 8, b.y + 12, s * 0.75, s * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(b.x, b.y - 4 - Math.sin(t * 3 + i) * 3);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(-s, -s, s, s);
    g.addColorStop(0, COL.boxA);
    g.addColorStop(1, COL.boxB);
    ctx.fillStyle = g;
    ctx.strokeStyle = COL.boxEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.18);
    ctx.fill();
    ctx.stroke();
    // a shine across one corner
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-s / 2 + 4, -s / 2 + 4);
    ctx.lineTo(-s / 2 + s * 0.45, -s / 2 + 4);
    ctx.lineTo(-s / 2 + 4, -s / 2 + s * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // the "?" stays upright
    ctx.fillStyle = COL.boxMark;
    ctx.font = `900 ${Math.round(s * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', b.x, b.y - 3 - Math.sin(t * 3 + i) * 3);
  }
}

/** Oil slicks: a glossy black puddle of a few blobs, with a rainbow sheen; it fades at the end. */
export function drawOils(ctx, world, t) {
  for (const o of world.oils) {
    const a = Math.min(1, o.life / 1.5) * Math.min(1, o.age / 0.15);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    const grow = Math.min(1, 0.4 + o.age * 3);
    const blobs = 5;
    ctx.fillStyle = COL.oil;
    ctx.beginPath();
    for (let i = 0; i < blobs; i++) {
      const ang = (i / blobs) * TAU + o.id * 1.7;
      const rr = o.r * (0.45 + ((o.id * 7 + i * 13) % 5) * 0.06) * grow;
      const off = o.r * 0.42 * grow;
      ctx.moveTo(o.x + Math.cos(ang) * off + rr, o.y + Math.sin(ang) * off);
      ctx.arc(o.x + Math.cos(ang) * off, o.y + Math.sin(ang) * off, rr, 0, TAU);
    }
    ctx.moveTo(o.x + o.r * 0.6 * grow, o.y);
    ctx.arc(o.x, o.y, o.r * 0.6 * grow, 0, TAU);
    ctx.fill();
    // glossy highlights that shimmer a little
    const sh = 0.75 + 0.25 * Math.sin(t * 2 + o.id);
    ctx.globalAlpha = a * sh;
    ctx.fillStyle = COL.oilSheen;
    ctx.beginPath();
    ctx.ellipse(o.x - o.r * 0.22 * grow, o.y - o.r * 0.2 * grow, o.r * 0.3 * grow, o.r * 0.1 * grow, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COL.oilSheen2;
    ctx.beginPath();
    ctx.ellipse(o.x + o.r * 0.2 * grow, o.y + o.r * 0.18 * grow, o.r * 0.2 * grow, o.r * 0.07 * grow, -0.5, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** A shield bubble round a kart (blinks in its last second). */
export function drawShield(ctx, k, t) {
  if (k.shield <= 0) return;
  if (k.shield < 1 && Math.sin(t * 40) < 0) return;
  const r = 44 + Math.sin(t * 6) * 1.5;
  const g = ctx.createRadialGradient(k.x, k.y, r * 0.5, k.x, k.y, r);
  g.addColorStop(0, COL.shield + '0.04)');
  g.addColorStop(1, COL.shield + '0.32)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(k.x, k.y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COL.shieldEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = COL.shield + '0.8)';
  ctx.beginPath();
  ctx.arc(k.x, k.y, r - 5, t * 3, t * 3 + 0.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(k.x, k.y, r - 5, t * 3 + Math.PI, t * 3 + Math.PI + 0.9);
  ctx.stroke();
}

/** Item icon centred at (x, y), about s units across. */
export function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 40, s / 40);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (item === 'boost') {
    // a lightning bolt over a flame
    ctx.fillStyle = COL.itemBoost;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.bezierCurveTo(12, -6, 16, 4, 12, 12);
    ctx.bezierCurveTo(8, 19, -8, 19, -12, 12);
    ctx.bezierCurveTo(-16, 4, -10, -4, -6, -8);
    ctx.bezierCurveTo(-6, -2, -2, 0, 0, -19);
    ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.moveTo(3, -10);
    ctx.lineTo(-6, 3);
    ctx.lineTo(0, 3);
    ctx.lineTo(-3, 14);
    ctx.lineTo(7, 0);
    ctx.lineTo(1, 0);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'shield') {
    ctx.fillStyle = COL.itemShield;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(15, -12);
    ctx.quadraticCurveTo(15, 10, 0, 19);
    ctx.quadraticCurveTo(-15, 10, -15, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(-10, -9);
    ctx.quadraticCurveTo(-10, 6, 0, 13);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'oil') {
    // a drop over a puddle
    ctx.fillStyle = COL.itemOil;
    ctx.beginPath();
    ctx.ellipse(0, 13, 17, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a1e40';
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.bezierCurveTo(6, -8, 12, -2, 12, 4);
    ctx.arc(0, 4, 12, 0, Math.PI);
    ctx.bezierCurveTo(-12, -2, -6, -8, 0, -19);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,160,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-4, 2, 3, 5, 0.4, 0, TAU);
    ctx.fill();
  } else if (item === 'shock') {
    ctx.strokeStyle = COL.itemShock;
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 4 - i;
      ctx.globalAlpha = 1 - i * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, 7 + i * 6.5, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
