// Canvas drawing for Trap Temple. Flat cartoon art drawn in code — no image files.

export const COLORS = {
  page: '#2a1d14', // outside the play area
  bg: '#4a3527', // temple interior
  bgBrick: 'rgba(0,0,0,0.12)',
  stone: '#c9a46a', // sandstone blocks
  stoneTop: '#e2c48c',
  stoneLine: 'rgba(80,50,20,0.35)',
  skin: '#e0a878',
  shirt: '#2f9c95',
  pants: '#5b3a24',
  hat: '#d9b45a',
  hatBand: '#8a5a2b',
  eye: '#1d140e',
  text: '#fff3dc',
  btn: 'rgba(255,243,220,0.18)',
  btnDown: 'rgba(255,243,220,0.38)',
  btnIcon: 'rgba(255,243,220,0.85)',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawPage(ctx, view) {
  ctx.fillStyle = COLORS.page;
  ctx.fillRect(0, 0, view.w, view.h);
}

/** Temple back wall with a faint brick pattern. */
export function drawBackdrop(ctx, area) {
  const { x, y, w, h, tile: t } = area;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.bgBrick;
  ctx.lineWidth = Math.max(1, t * 0.04);
  ctx.beginPath();
  for (let r = 0; r * t * 0.5 < h; r++) {
    const yy = y + r * t * 0.5;
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
    const off = (r % 2) * t * 0.5;
    for (let xx = x + off; xx < x + w; xx += t) {
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, Math.min(yy + t * 0.5, y + h));
    }
  }
  ctx.stroke();
}

/** Solid sandstone tiles; a lighter top edge where the tile above is open. */
export function drawTiles(ctx, area, map) {
  const t = area.tile;
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (!map.solid(c, r)) continue;
      const px = area.x + c * t;
      const py = area.y + r * t;
      ctx.fillStyle = COLORS.stone;
      ctx.fillRect(px, py, t + 0.5, t + 0.5);
      if (r > 0 && !map.solid(c, r - 1)) {
        ctx.fillStyle = COLORS.stoneTop;
        ctx.fillRect(px, py, t + 0.5, t * 0.18);
      }
      ctx.strokeStyle = COLORS.stoneLine;
      ctx.lineWidth = Math.max(1, t * 0.04);
      ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
    }
  }
}

/** Small explorer: safari hat, teal shirt, brown trousers; squash/stretch on jump and land. */
export function drawPlayer(ctx, area, p) {
  const t = area.tile;
  const sx = 1 - p.squash * 0.18;
  const sy = 1 + p.squash * 0.22;
  const cx = area.x + (p.x + p.w / 2) * t;
  const by = area.y + (p.y + p.h) * t; // feet
  const w = p.w * t;
  const h = p.h * t;

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(sx * p.face, sy);

  // legs (simple 2-frame swing while running)
  const swing = p.onGround && Math.abs(p.vx) > 0.5 ? Math.sin(p.runT * 2.2) * w * 0.14 : 0;
  ctx.fillStyle = COLORS.pants;
  ctx.fillRect(-w * 0.3 + swing, -h * 0.32, w * 0.24, h * 0.32);
  ctx.fillRect(w * 0.06 - swing, -h * 0.32, w * 0.24, h * 0.32);

  // body
  ctx.fillStyle = COLORS.shirt;
  rr(ctx, -w * 0.4, -h * 0.68, w * 0.8, h * 0.4, w * 0.15);
  ctx.fill();

  // head
  ctx.fillStyle = COLORS.skin;
  ctx.beginPath();
  ctx.arc(0, -h * 0.8, w * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // eye (looks the way he faces)
  ctx.fillStyle = COLORS.eye;
  ctx.beginPath();
  ctx.arc(w * 0.13, -h * 0.8, w * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // hat: brim + crown + band
  ctx.fillStyle = COLORS.hat;
  rr(ctx, -w * 0.46, -h * 0.97, w * 0.92, h * 0.07, h * 0.03);
  ctx.fill();
  rr(ctx, -w * 0.26, -h * 1.12, w * 0.52, h * 0.18, w * 0.12);
  ctx.fill();
  ctx.fillStyle = COLORS.hatBand;
  ctx.fillRect(-w * 0.26, -h * 1.0, w * 0.52, h * 0.04);

  ctx.restore();
}

/** Round on-screen buttons with arrow icons. */
export function drawButtons(ctx, buttons, held) {
  for (const b of buttons) {
    ctx.fillStyle = held[b.name] ? COLORS.btnDown : COLORS.btn;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();

    const s = b.r * 0.38;
    ctx.fillStyle = COLORS.btnIcon;
    ctx.beginPath();
    if (b.name === 'left') {
      ctx.moveTo(b.x - s, b.y);
      ctx.lineTo(b.x + s * 0.7, b.y - s);
      ctx.lineTo(b.x + s * 0.7, b.y + s);
    } else if (b.name === 'right') {
      ctx.moveTo(b.x + s, b.y);
      ctx.lineTo(b.x - s * 0.7, b.y - s);
      ctx.lineTo(b.x - s * 0.7, b.y + s);
    } else {
      ctx.moveTo(b.x, b.y - s);
      ctx.lineTo(b.x + s, b.y + s * 0.7);
      ctx.lineTo(b.x - s, b.y + s * 0.7);
    }
    ctx.closePath();
    ctx.fill();
  }
}
