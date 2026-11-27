// Drawing: sky, parallax farmland, ground, bridges, the barn at the finish, tractor, trailer and pumpkins.
// All code-drawn (no image files). World drawing uses metres with y up (see worldTransform);
// the backdrop is drawn in screen pixels and scrolls slower than the world (parallax).

// ---------- small helpers ----------
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function fillStroke(ctx, fill, line, lw) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** Run fn in a body's local frame (metres, y up). */
function inBody(ctx, body, fn) {
  const p = body.getPosition();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(body.getAngle());
  fn();
  ctx.restore();
}

// cam: { x, y, ppm, w, h } — world point (cam.x, cam.y) sits at the screen centre
export function worldTransform(ctx, cam) {
  ctx.setTransform(cam.ppm, 0, 0, -cam.ppm, cam.w / 2 - cam.x * cam.ppm, cam.h / 2 + cam.y * cam.ppm);
}

// ---------- backdrop (screen pixels) ----------
export function drawBackdrop(ctx, cam, seed = 0) {
  const { w, h, ppm } = cam;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#5fb0e6');
  sky.addColorStop(0.55, '#a9daf0');
  sky.addColorStop(1, '#f7e7bd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // sun with a soft glow
  const sx = w * 0.8;
  const sy = h * 0.18;
  const sr = Math.min(w, h) * 0.06;
  const glow = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 4);
  glow.addColorStop(0, 'rgba(255,240,180,0.7)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fillStyle = '#fff4c4';
  ctx.fill();

  // clouds drift very slowly
  const span = w * 1.6;
  for (let i = 0; i < 6; i++) {
    const cx = ((((hash(i + seed * 7) * span - cam.x * ppm * 0.04) % span) + span) % span) - w * 0.3;
    const cy = h * (0.08 + hash(i * 3.1 + seed) * 0.28);
    const s = ppm * (0.9 + hash(i * 5.7) * 0.8);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [dx, dy, ex, ey] of [
      [0, 0, 1.6, 0.55],
      [-0.7, 0.1, 0.8, 0.45],
      [0.4, -0.35, 0.8, 0.6],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, ex * s, ey * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // two hill bands: far (bluish) and near (green, with trees and the odd farm building)
  hillBand(ctx, cam, { factor: 0.12, base: 0.6, amp: 1.3, color: '#b4d3cd', seed: seed + 1 });
  hillBand(ctx, cam, { factor: 0.3, base: 0.68, amp: 1.2, color: '#8cbf63', seed: seed + 2, trees: true });
}

function hillBand(ctx, cam, { factor, base, amp, color, seed, trees }) {
  const { w, h, ppm } = cam;
  const horizon = h * base + cam.y * ppm * factor;
  const scale = ppm * 0.9;
  const hAt = (u) =>
    amp * (Math.sin(u * 0.11 + seed) * 0.6 + Math.sin(u * 0.047 + seed * 2.3) * 0.9 + Math.sin(u * 0.23 + seed * 4.1) * 0.25 + 1.6);
  const uAt = (px) => cam.x * factor + (px - w / 2) / scale;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let px = 0; px <= w + 8; px += 8) ctx.lineTo(px, horizon - hAt(uAt(px)) * scale);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (!trees) return;
  // trees every few metres of this band, placed by a hash so they stay put while scrolling
  const step = 4;
  const u0 = Math.floor(uAt(-40) / step);
  const u1 = Math.ceil(uAt(w + 40) / step);
  for (let k = u0; k <= u1; k++) {
    const r = hash(k + seed * 13);
    if (r < 0.45) continue;
    const u = (k + hash(k * 1.7) * 0.6) * step;
    const px = w / 2 + (u - cam.x * factor) * scale;
    const py = horizon - hAt(u) * scale + 2;
    const s = scale * (0.55 + r * 0.45);
    if (r > 0.97) {
      farmhouse(ctx, px, py, s * 1.4);
      continue;
    }
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(px - s * 0.08, py - s * 0.9, s * 0.16, s * 0.9);
    ctx.fillStyle = r > 0.72 ? '#5f9a47' : '#6fae50';
    for (const [dx, dy, rr0] of [
      [0, -1.15, 0.5],
      [-0.3, -0.85, 0.35],
      [0.32, -0.88, 0.36],
    ]) {
      ctx.beginPath();
      ctx.arc(px + dx * s, py + dy * s, rr0 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function farmhouse(ctx, x, y, s) {
  ctx.fillStyle = '#c9a77a';
  ctx.fillRect(x - s * 0.6, y - s * 0.7, s * 1.2, s * 0.7);
  ctx.fillStyle = '#9a4b3a';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.72, y - s * 0.68);
  ctx.lineTo(x, y - s * 1.15);
  ctx.lineTo(x + s * 0.72, y - s * 0.68);
  ctx.fill();
  ctx.fillStyle = '#5b4431';
  ctx.fillRect(x - s * 0.12, y - s * 0.35, s * 0.24, s * 0.35);
}

// ---------- ground (world) ----------
// groundAt(x) → road height; used to dress the surface with tufts, flowers and stones
export function drawGround(ctx, cam, pts, groundAt) {
  const left = cam.x - cam.w / 2 / cam.ppm - 2;
  const right = cam.x + cam.w / 2 / cam.ppm + 2;
  const bottom = cam.y - cam.h / 2 / cam.ppm - 2;
  const vis = pts.filter((p, i) => p.x >= left - 1 && p.x <= right + 1 && i > 0);
  if (!vis.length) return;
  const surface = () => {
    ctx.beginPath();
    for (const p of vis) ctx.lineTo(p.x, p.y);
  };
  ctx.beginPath();
  ctx.moveTo(vis[0].x, bottom);
  for (const p of vis) ctx.lineTo(p.x, p.y);
  ctx.lineTo(vis[vis.length - 1].x, bottom);
  ctx.closePath();
  const top = Math.max(...vis.map((p) => p.y));
  const soil = ctx.createLinearGradient(0, top, 0, bottom);
  soil.addColorStop(0, '#93603a');
  soil.addColorStop(1, '#5a3820');
  ctx.fillStyle = soil;
  ctx.fill();

  // stones in the soil, just under the surface
  for (let k = Math.floor(left / 1.9); k <= right / 1.9; k++) {
    const r = hash(k * 2.3);
    if (r < 0.55) continue;
    const x = k * 1.9 + hash(k) * 1.2;
    const y = groundAt(x) - 0.5 - hash(k * 7.1) * 1.6;
    ctx.fillStyle = r > 0.8 ? '#7a6a5c' : '#6d4a2e';
    ctx.beginPath();
    ctx.ellipse(x, y, 0.16 + r * 0.12, 0.1 + r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // grass edge: dark band, bright top line
  surface();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3f8a2e';
  ctx.lineWidth = 0.42;
  ctx.stroke();
  surface();
  ctx.strokeStyle = '#6cc24a';
  ctx.lineWidth = 0.18;
  ctx.stroke();

  // tufts and flowers on top
  ctx.lineCap = 'round';
  for (let k = Math.floor(left / 0.8); k <= right / 0.8; k++) {
    const r = hash(k * 1.3 + 5);
    if (r < 0.35) continue;
    const x = k * 0.8 + hash(k * 4.1) * 0.5;
    const y = groundAt(x) + 0.08;
    ctx.strokeStyle = r > 0.7 ? '#4f9e38' : '#5fb444';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    for (const dx of [-0.08, 0, 0.08]) {
      ctx.moveTo(x + dx * 0.5, y);
      ctx.lineTo(x + dx * 1.6, y + 0.18 + (dx === 0 ? 0.08 : 0));
    }
    ctx.stroke();
    if (r > 0.92) {
      ctx.fillStyle = r > 0.96 ? '#fff4f0' : '#ffd23f';
      ctx.beginPath();
      ctx.arc(x, y + 0.3, 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineCap = 'butt';
}

// ---------- start patch, finish flag and barn (world, behind the vehicle) ----------
export function drawStartPatch(ctx, groundAt) {
  // the pumpkin field the load comes from
  for (let i = 0; i < 7; i++) {
    const x = -7.5 + i * 1.05 + hash(i) * 0.3;
    const y = groundAt(x);
    const s = 0.75 + hash(i * 3.3) * 0.4;
    ctx.strokeStyle = '#3f7a2a';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(x - 0.5, y + 0.05);
    ctx.quadraticCurveTo(x, y + 0.35, x + 0.5, y + 0.05);
    ctx.stroke();
    pumpkinArt(ctx, 0.26 * s, 0.22 * s, x, y + 0.2 * s, 0);
  }
  // wooden sign
  const sx = -0.6;
  const sy = groundAt(sx);
  ctx.fillStyle = '#7a5532';
  ctx.fillRect(sx - 0.05, sy, 0.1, 1.2);
  rrect(ctx, sx - 0.55, sy + 0.85, 1.1, 0.5, 0.06);
  fillStroke(ctx, '#b98a52', '#5a3a1c', 0.04);
}

export function drawFinish(ctx, finishX, groundAt) {
  // barn a little past the flag
  const bx = finishX + 13;
  const by = groundAt(bx);
  const W = 7;
  const H = 4.2;
  ctx.fillStyle = '#b8322a';
  ctx.beginPath();
  ctx.moveTo(bx - W / 2, by);
  ctx.lineTo(bx - W / 2, by + H);
  ctx.lineTo(bx - W * 0.3, by + H + 1.4);
  ctx.lineTo(bx, by + H + 2.2);
  ctx.lineTo(bx + W * 0.3, by + H + 1.4);
  ctx.lineTo(bx + W / 2, by + H);
  ctx.lineTo(bx + W / 2, by);
  ctx.closePath();
  fillStroke(ctx, '#b8322a', '#6e1a14', 0.08);
  // roof trim
  ctx.strokeStyle = '#f3ead8';
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  ctx.moveTo(bx - W / 2 - 0.2, by + H - 0.1);
  ctx.lineTo(bx - W * 0.3, by + H + 1.4);
  ctx.lineTo(bx, by + H + 2.2);
  ctx.lineTo(bx + W * 0.3, by + H + 1.4);
  ctx.lineTo(bx + W / 2 + 0.2, by + H - 0.1);
  ctx.stroke();
  // big door with the white X
  const dw = 2.6;
  const dh = 3;
  ctx.fillStyle = '#8f241e';
  ctx.fillRect(bx - dw / 2, by, dw, dh);
  ctx.strokeStyle = '#f3ead8';
  ctx.lineWidth = 0.16;
  ctx.strokeRect(bx - dw / 2, by, dw, dh);
  ctx.beginPath();
  ctx.moveTo(bx - dw / 2, by);
  ctx.lineTo(bx + dw / 2, by + dh);
  ctx.moveTo(bx + dw / 2, by);
  ctx.lineTo(bx - dw / 2, by + dh);
  ctx.stroke();
  // hay loft window
  ctx.fillStyle = '#3a1d10';
  ctx.fillRect(bx - 0.5, by + H + 0.2, 1, 0.9);
  ctx.strokeRect(bx - 0.5, by + H + 0.2, 1, 0.9);
  // hay bales
  for (const [dx, dy] of [
    [-W / 2 - 1.2, 0],
    [-W / 2 - 2.5, 0],
    [-W / 2 - 1.85, 0.7],
  ]) {
    const x = bx + dx;
    rrect(ctx, x - 0.6, groundAt(x) + dy, 1.2, 0.7, 0.12);
    fillStroke(ctx, '#e6c25a', '#a98428', 0.05);
  }

  // finish flag
  const y = groundAt(finishX);
  ctx.fillStyle = '#4a3324';
  ctx.fillRect(finishX - 0.06, y, 0.12, 3.2);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(finishX + 0.06, y + 3.2);
  ctx.quadraticCurveTo(finishX + 0.8, y + 3.05, finishX + 1.5, y + 2.75);
  ctx.quadraticCurveTo(finishX + 0.8, y + 2.6, finishX + 0.06, y + 2.3);
  ctx.closePath();
  fillStroke(ctx, '#ffd23f', '#a8741a', 0.04);
}

// ---------- bridges ----------
export function drawBridges(ctx, bridges, planks, groundAt) {
  // the ravine under each bridge: dark earth instead of the hills showing through
  for (const b of bridges) {
    const bottom = groundAt((b.x0 + b.x1) / 2);
    const g = ctx.createLinearGradient(0, b.y, 0, bottom);
    g.addColorStop(0, '#6b4528');
    g.addColorStop(1, '#2e1c0f');
    ctx.beginPath();
    ctx.moveTo(b.x0 - 0.05, b.y);
    ctx.lineTo(b.x0 + 0.3, bottom - 0.05);
    ctx.lineTo(b.x1 - 0.3, bottom - 0.05);
    ctx.lineTo(b.x1 + 0.05, b.y);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    for (let k = 0; k < (b.x1 - b.x0) / 1.5; k++) {
      const x = b.x0 + 0.8 + k * 1.5 + hash(k + b.x0) * 0.6;
      ctx.fillStyle = hash(k * 3 + b.x0) > 0.5 ? '#5a4a3e' : '#4a3a2e';
      ctx.beginPath();
      ctx.ellipse(x, bottom + 0.1, 0.3 + hash(k) * 0.25, 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const b of bridges) {
    for (const x of [b.x0, b.x1]) {
      rrect(ctx, x - 0.1, b.y - 0.4, 0.2, 1.4, 0.04);
      fillStroke(ctx, '#7a5532', '#3e2816', 0.03);
    }
  }
  // rope along the plank tops, between the posts
  for (const b of bridges) {
    const row = planks.filter((p) => p.getPosition().x > b.x0 && p.getPosition().x < b.x1);
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(b.x0, b.y + 0.95);
    for (const p of row) ctx.lineTo(p.getPosition().x, p.getPosition().y + 0.62);
    ctx.lineTo(b.x1, b.y + 0.95);
    ctx.stroke();
  }
  for (const p of planks) {
    inBody(ctx, p, () => {
      const s = p.getFixtureList().getShape();
      const hw = Math.abs(s.m_vertices[0].x);
      rrect(ctx, -hw, -0.08, hw * 2, 0.16, 0.03);
      fillStroke(ctx, '#b98a52', '#5a3a1c', 0.035);
      ctx.fillStyle = '#4a3324';
      for (const nx of [-hw + 0.1, hw - 0.1]) {
        ctx.beginPath();
        ctx.arc(nx, 0, 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

// ---------- pumpkins ----------
function pumpkinArt(ctx, rx, ry, x = 0, y = 0, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const g = ctx.createRadialGradient(-rx * 0.35, ry * 0.4, rx * 0.1, 0, 0, rx * 1.15);
  g.addColorStop(0, '#ffb347');
  g.addColorStop(0.7, '#f0841e');
  g.addColorStop(1, '#c65e10');
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
  fillStroke(ctx, g, '#8a4310', 0.025);
  // ribs
  ctx.strokeStyle = 'rgba(138,67,16,0.55)';
  ctx.lineWidth = 0.022;
  for (const k of [0.55, 0.15]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * k, ry * 1.0, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // stem + leaf
  ctx.strokeStyle = '#4f6b22';
  ctx.lineWidth = 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, ry * 0.85);
  ctx.quadraticCurveTo(0.02, ry + 0.08, 0.07, ry + 0.11);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#5fa040';
  ctx.beginPath();
  ctx.ellipse(-0.07, ry + 0.03, 0.07, 0.03, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPumpkin(ctx, body, alpha) {
  const s = body.getFixtureList().getShape();
  let rx = 0;
  let ry = 0;
  for (let i = 0; i < s.m_count; i++) {
    rx = Math.max(rx, Math.abs(s.m_vertices[i].x));
    ry = Math.max(ry, Math.abs(s.m_vertices[i].y));
  }
  ctx.globalAlpha = alpha;
  const p = body.getPosition();
  pumpkinArt(ctx, rx, ry, p.x, p.y, body.getAngle());
  ctx.globalAlpha = 1;
}

function drawChunk(ctx, body, alpha) {
  ctx.globalAlpha = alpha;
  inBody(ctx, body, () => {
    const s = body.getFixtureList().getShape();
    const vs = s.m_vertices.slice(0, s.m_count);
    ctx.beginPath();
    ctx.moveTo(vs[0].x, vs[0].y);
    for (const q of vs) ctx.lineTo(q.x, q.y);
    ctx.closePath();
    fillStroke(ctx, '#f0841e', '#8a4310', 0.025);
    // the cut face: pale flesh with a few seeds, along the straight edge at local x = 0
    // (planck re-orders polygon vertices, so find the cut edge by value)
    const far = vs.reduce((m, q) => (Math.abs(q.x) > Math.abs(m.x) ? q : m));
    const dir = Math.sign(far.x);
    const edge = vs.filter((q) => Math.abs(q.x) < 1e-4).map((q) => q.y);
    const top = Math.max(...edge);
    const bottom = Math.min(...edge);
    ctx.beginPath();
    ctx.moveTo(0, top * 0.8);
    ctx.quadraticCurveTo(dir * 0.17, 0, 0, bottom * 0.8);
    ctx.closePath();
    ctx.fillStyle = '#ffd27a';
    ctx.fill();
    ctx.fillStyle = '#fff6dc';
    for (const sy of [-0.07, 0, 0.07]) {
      ctx.beginPath();
      ctx.ellipse(dir * 0.05, sy, 0.025, 0.017, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

// ---------- tractor + trailer ----------
const RED = '#d8402f';
const RED_DARK = '#9e2a1d';
const OUTLINE = '#4a1710';

function tyre(ctx, body, rimColor) {
  const r = body.getFixtureList().getShape().getRadius();
  inBody(ctx, body, () => {
    // tread lugs around the edge
    ctx.fillStyle = '#1e1e1e';
    const n = Math.round(r * 22);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate((i / n) * Math.PI * 2);
      ctx.fillRect(r - 0.07, -0.05, 0.1, 0.1);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.02, 0, Math.PI * 2);
    fillStroke(ctx, '#2b2b2b', '#151515', 0.03);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    fillStroke(ctx, rimColor, 'rgba(0,0,0,0.35)', 0.03);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 0.03;
    ctx.stroke();
    ctx.fillStyle = '#444';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#3a3a3a';
    ctx.fill();
  });
}

function tractorBody(ctx, chassis) {
  inBody(ctx, chassis, () => {
    // hitch bar
    ctx.fillStyle = '#3d3d3d';
    ctx.fillRect(-1.6, -0.16, 0.5, 0.12);
    // exhaust pipe on the hood
    rrect(ctx, 0.42, 0.62, 0.09, 0.62, 0.03);
    fillStroke(ctx, '#4a4a4a', '#222', 0.025);
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0.4, 1.2, 0.13, 0.05);
    // cab: posts, roof, glass, driver
    ctx.fillStyle = 'rgba(170,220,240,0.55)';
    ctx.fillRect(-0.95, 0.3, 0.82, 0.9);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-0.95, 0.3, 0.82, 0.9);
    ctx.clip();
    // driver: blue shirt, face, straw hat
    ctx.fillStyle = '#3b6fb0';
    rrect(ctx, -0.72, 0.3, 0.42, 0.42, 0.12);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-0.48, 0.86, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#e3a979';
    ctx.fill();
    ctx.fillStyle = '#e9c45a';
    ctx.beginPath();
    ctx.ellipse(-0.5, 0.97, 0.26, 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    rrect(ctx, -0.64, 0.97, 0.28, 0.13, 0.05);
    ctx.fill();
    // steering wheel
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(-0.3, 0.45);
    ctx.lineTo(-0.18, 0.66);
    ctx.stroke();
    // glass shine
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(-0.3, 1.15);
    ctx.lineTo(-0.15, 0.95);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#2f2f2f';
    ctx.fillRect(-1.0, 0.28, 0.08, 0.98);
    ctx.fillRect(-0.18, 0.28, 0.08, 0.98);
    rrect(ctx, -1.08, 1.2, 1.08, 0.12, 0.04);
    fillStroke(ctx, RED, OUTLINE, 0.03);
    // hood with grille and headlight
    rrect(ctx, 0.18, 0.26, 1.14, 0.46, 0.1);
    fillStroke(ctx, RED, OUTLINE, 0.035);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0.28, 0.6, 0.9, 0.05);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(1.24, 0.3, 0.1, 0.36);
    ctx.fillStyle = '#777';
    for (let y = 0.34; y < 0.64; y += 0.07) ctx.fillRect(1.25, y, 0.08, 0.025);
    ctx.beginPath();
    ctx.arc(1.22, 0.62, 0.07, 0, Math.PI * 2);
    fillStroke(ctx, '#fff2a8', '#8a6a1a', 0.02);
    // main body
    rrect(ctx, -1.2, -0.28, 2.5, 0.58, 0.1);
    fillStroke(ctx, RED, OUTLINE, 0.035);
    ctx.fillStyle = RED_DARK;
    ctx.fillRect(-1.15, -0.26, 2.4, 0.12);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(-1.1, 0.16, 2.3, 0.05);
  });
}

function tractorFender(ctx, chassis) {
  inBody(ctx, chassis, () => {
    // arch over the big rear wheel
    ctx.beginPath();
    ctx.arc(-0.6, -0.15, 0.8, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.arc(-0.6, -0.15, 0.68, 0.88 * Math.PI, 0.12 * Math.PI, true);
    ctx.closePath();
    fillStroke(ctx, RED, OUTLINE, 0.035);
  });
}

function trailerBack(ctx, bed) {
  inBody(ctx, bed, () => {
    // back side board (behind the load) — gives the box some depth
    ctx.fillStyle = '#8a5d30';
    ctx.fillRect(-1.14, 0.06, 2.28, 0.46);
    ctx.strokeStyle = 'rgba(60,35,15,0.5)';
    ctx.lineWidth = 0.025;
    for (const y of [0.21, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(-1.14, y);
      ctx.lineTo(1.14, y);
      ctx.stroke();
    }
  });
}

function trailerFront(ctx, bed) {
  inBody(ctx, bed, () => {
    // drawbar
    ctx.fillStyle = '#3d3d3d';
    ctx.fillRect(1.15, -0.1, 0.82, 0.1);
    // floor and end posts
    rrect(ctx, -1.2, -0.07, 2.4, 0.14, 0.03);
    fillStroke(ctx, '#b98a52', '#5a3a1c', 0.03);
    for (const x of [-1.2, 1.08]) {
      rrect(ctx, x, -0.02, 0.12, 0.64, 0.03);
      fillStroke(ctx, '#a8743f', '#5a3a1c', 0.03);
    }
    // front side board (low, so the load stays visible)
    rrect(ctx, -1.14, 0.02, 2.28, 0.12, 0.03);
    fillStroke(ctx, '#c69458', '#5a3a1c', 0.025);
    ctx.fillStyle = '#4a3324';
    for (const x of [-0.6, 0, 0.6]) {
      ctx.beginPath();
      ctx.arc(x, 0.08, 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Vehicle, load and broken halves, in back-to-front order. clock fades the halves out. */
export function drawVehicle(ctx, g, chunkLife = 3) {
  const t = g.tractor;
  ctx.lineJoin = 'round';
  trailerBack(ctx, t.bed);
  for (const p of g.cargo) if (!p.cracked) drawPumpkin(ctx, p.body, p.lost ? 0.6 : 1);
  for (const c of g.chunks) {
    const a = Math.min(1, chunkLife - (g.clock - c.born));
    if (a > 0) drawChunk(ctx, c.body, a);
  }
  trailerFront(ctx, t.bed);
  tyre(ctx, t.tWheel, '#d8402f');
  tractorBody(ctx, t.chassis);
  tyre(ctx, t.front, '#e8b931');
  tyre(ctx, t.rear, '#e8b931');
  tractorFender(ctx, t.chassis);
}
