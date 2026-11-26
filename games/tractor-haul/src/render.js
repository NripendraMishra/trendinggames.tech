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

export function drawBodies(ctx, world, ppm) {
  ctx.lineWidth = 2 / ppm;
  for (let b = world.getBodyList(); b; b = b.getNext()) {
    if (!b.isDynamic()) continue;
    const p = b.getPosition();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(b.getAngle());
    for (let f = b.getFixtureList(); f; f = f.getNext()) {
      const s = f.getShape();
      const type = s.getType();
      if (type === 'circle') {
        const c = s.getCenter();
        const r = s.getRadius();
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#2f2f2f';
        ctx.fill();
        ctx.strokeStyle = '#111';
        ctx.stroke();
        // spoke so the rotation is visible
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + r * 0.9, c.y);
        ctx.strokeStyle = '#ffd36e';
        ctx.stroke();
      } else if (type === 'polygon') {
        const v = s.m_vertices;
        ctx.beginPath();
        ctx.moveTo(v[0].x, v[0].y);
        for (let i = 1; i < s.m_count; i++) ctx.lineTo(v[i].x, v[i].y);
        ctx.closePath();
        ctx.fillStyle = '#d8402f';
        ctx.fill();
        ctx.strokeStyle = '#7a1d14';
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export function drawHud(ctx, lines) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `600 ${Math.round(14 * devicePixelRatio)}px system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  lines.forEach((t, i) => {
    const y = (10 + i * 20) * devicePixelRatio;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillText(t, 13 * devicePixelRatio, y + devicePixelRatio);
    ctx.fillStyle = '#fff';
    ctx.fillText(t, 12 * devicePixelRatio, y);
  });
}

export function drawBanner(ctx, w, h, text) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, h / 2 - 40 * devicePixelRatio, w, 80 * devicePixelRatio);
  ctx.fillStyle = '#ffd36e';
  ctx.font = `800 ${Math.round(32 * devicePixelRatio)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
  ctx.textAlign = 'left';
}
