// Step 1 drawing: sky, filled ground and simple outlines of every physics body.
// The real art (tractor, fields, parallax hills) comes in the "feel" step.

export function drawSky(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7cc4ee');
  g.addColorStop(1, '#d9f0f7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// cam: { x, y, ppm, w, h } — world point (cam.x, cam.y) sits at the screen centre
export function worldTransform(ctx, cam) {
  ctx.setTransform(cam.ppm, 0, 0, -cam.ppm, cam.w / 2 - cam.x * cam.ppm, cam.h / 2 + cam.y * cam.ppm);
}

export function drawGround(ctx, cam, pts) {
  const left = cam.x - cam.w / 2 / cam.ppm - 2;
  const right = cam.x + cam.w / 2 / cam.ppm + 2;
  const bottom = cam.y - cam.h / 2 / cam.ppm - 2;
  const vis = pts.filter((p, i) => p.x >= left - 1 && p.x <= right + 1 && i > 0);
  if (!vis.length) return;
  ctx.beginPath();
  ctx.moveTo(vis[0].x, bottom);
  for (const p of vis) ctx.lineTo(p.x, p.y);
  ctx.lineTo(vis[vis.length - 1].x, bottom);
  ctx.closePath();
  ctx.fillStyle = '#8a5a34';
  ctx.fill();
  ctx.beginPath();
  for (const p of vis) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = '#5daa3c';
  ctx.lineWidth = 0.35;
  ctx.stroke();
}

export function drawFlag(ctx, x, y) {
  ctx.fillStyle = '#3b2a1e';
  ctx.fillRect(x - 0.06, y, 0.12, 3);
  ctx.fillStyle = '#e8433a';
  ctx.beginPath();
  ctx.moveTo(x + 0.06, y + 3);
  ctx.lineTo(x + 1.4, y + 2.6);
  ctx.lineTo(x + 0.06, y + 2.2);
  ctx.fill();
}

// Placeholder colours per fixture kind — the drawn tractor art replaces this in the "feel" step.
const COLORS = {
  body: ['#d8402f', '#7a1d14'],
  hood: ['#e85a3f', '#7a1d14'],
  cab: ['#9cc9d8', '#3d4f57'],
  hitch: ['#555', '#222'],
  bed: ['#a8743f', '#5a3a1c'],
  drawbar: ['#555', '#222'],
  pumpkin: ['#f08a24', '#8a4310'],
  tyre: ['#2f2f2f', '#111'],
  plank: ['#b98a52', '#5a3a1c'],
  chunk: ['#f08a24', '#8a4310'],
};

// clock: game simulation time, used to fade out the halves of broken pumpkins
export function drawBodies(ctx, world, ppm, clock = 0, chunkLife = 3) {
  ctx.lineWidth = 2 / ppm;
  ctx.lineJoin = 'round';
  for (let b = world.getBodyList(); b; b = b.getNext()) {
    if (!b.isDynamic()) continue;
    const p = b.getPosition();
    const data = b.getUserData();
    const cargo = data && 'lostAt' in data ? data : null;
    let alpha = cargo?.lost ? 0.55 : 1; // fallen out: faded
    if (data?.chunk) alpha = Math.max(0, Math.min(1, chunkLife - (clock - data.born)));
    if (alpha <= 0) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(b.getAngle());
    for (let f = b.getFixtureList(); f; f = f.getNext()) {
      const s = f.getShape();
      const kind = f.getUserData()?.kind;
      const [fill, line] = COLORS[kind] || ['#d8402f', '#7a1d14'];
      if (s.getType() === 'circle') {
        const c = s.getCenter();
        const r = s.getRadius();
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = line;
        ctx.stroke();
        // hub + spoke so the rotation is visible
        ctx.beginPath();
        ctx.arc(c.x, c.y, r * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = '#e8b931';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + r * 0.9, c.y);
        ctx.strokeStyle = '#e8b931';
        ctx.lineWidth = 4 / ppm;
        ctx.stroke();
        ctx.lineWidth = 2 / ppm;
      } else if (s.getType() === 'polygon') {
        const v = s.m_vertices;
        ctx.beginPath();
        ctx.moveTo(v[0].x, v[0].y);
        for (let i = 1; i < s.m_count; i++) ctx.lineTo(v[i].x, v[i].y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = line;
        ctx.stroke();
        if (kind === 'chunk') {
          // the cut face: pale flesh with a few seeds, near the straight edge at local x = 0
          // (planck re-orders polygon vertices, so find the cut edge by value)
          const vs = v.slice(0, s.m_count);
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
        }
        if (kind === 'pumpkin') {
          ctx.beginPath();
          ctx.moveTo(0, v[2].y * 0.9);
          ctx.lineTo(0.03, v[2].y + 0.1);
          ctx.strokeStyle = '#3f7a2a';
          ctx.lineWidth = 5 / ppm;
          ctx.stroke();
          ctx.lineWidth = 2 / ppm;
        }
      }
    }
    ctx.restore();
  }
}
