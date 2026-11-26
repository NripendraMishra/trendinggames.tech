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

/** Row of metal spikes sitting on the floor of their tile. */
export function drawSpikes(ctx, area, spikes) {
  const t = area.tile;
  for (const s of spikes) {
    const x = area.x + s.c * t;
    const y = area.y + (s.r + 1) * t;
    ctx.fillStyle = '#d8d2c4';
    ctx.strokeStyle = '#6d6658';
    ctx.lineWidth = Math.max(1, t * 0.04);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const bx = x + (i / 3) * t;
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + t / 6, y - t * 0.55);
      ctx.lineTo(bx + t / 3, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/** Temple doorway with a golden frame and a soft pulsing glow (it's the goal, it must stand out). */
export function drawDoor(ctx, area, door, time) {
  const t = area.tile;
  const x = area.x + door.c * t;
  const bottom = area.y + (door.r + 1) * t;
  const w = t * 0.9;
  const h = t * 1.6;
  const left = x + (t - w) / 2;
  const top = bottom - h;

  const glow = 0.35 + 0.25 * Math.sin(time * 3);
  const g = ctx.createRadialGradient(left + w / 2, bottom - h * 0.45, 0, left + w / 2, bottom - h * 0.45, t * 1.4);
  g.addColorStop(0, `rgba(255,210,110,${glow})`);
  g.addColorStop(1, 'rgba(255,210,110,0)');
  ctx.fillStyle = g;
  ctx.fillRect(left - t, top - t, w + t * 2, h + t * 2);

  // frame
  ctx.fillStyle = '#e0b84f';
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  ctx.lineTo(left, top + w / 2);
  ctx.arc(left + w / 2, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(left + w, bottom);
  ctx.closePath();
  ctx.fill();
  // dark opening
  const i = w * 0.16;
  ctx.fillStyle = '#1a110b';
  ctx.beginPath();
  ctx.moveTo(left + i, bottom);
  ctx.lineTo(left + i, top + w / 2);
  ctx.arc(left + w / 2, top + w / 2, w / 2 - i, Math.PI, 0);
  ctx.lineTo(left + w - i, bottom);
  ctx.closePath();
  ctx.fill();
}

/** "Level 1 · First Steps" on the left and the death counter on the right, drawn over the top wall row. */
export function drawHud(ctx, area, hud) {
  const t = area.tile;
  const y = area.y + t * 0.52;
  const size = Math.max(12, Math.round(t * 0.5));
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.lineWidth = Math.max(2, size * 0.18);
  ctx.strokeStyle = 'rgba(60,35,15,0.9)';
  ctx.fillStyle = COLORS.text;

  const left = `Level ${hud.level} · ${hud.name}`;
  ctx.textAlign = 'left';
  ctx.strokeText(left, area.x + t * 0.4, y);
  ctx.fillText(left, area.x + t * 0.4, y);

  const right = `Deaths: ${hud.deaths}`;
  ctx.textAlign = 'right';
  const s = hud.deathPop > 0 ? 1 + hud.deathPop * 0.35 : 1;
  ctx.save();
  ctx.translate(area.x + area.w - t * 0.4, y);
  ctx.scale(s, s);
  ctx.strokeText(right, 0, 0);
  ctx.fillText(right, 0, 0);
  ctx.restore();
}

/** Speech-bubble text with a bouncing arrow pointing down at (x, y). */
export function drawPointer(ctx, area, x, y, text, time) {
  const t = area.tile;
  const bob = Math.sin(time * 5) * t * 0.12;
  // arrow
  ctx.fillStyle = '#ffd36e';
  ctx.beginPath();
  ctx.moveTo(x, y + bob);
  ctx.lineTo(x - t * 0.3, y - t * 0.4 + bob);
  ctx.lineTo(x + t * 0.3, y - t * 0.4 + bob);
  ctx.closePath();
  ctx.fill();
  // bubble
  const size = Math.max(12, Math.round(t * 0.42));
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const tw = ctx.measureText(text).width;
  const bw = tw + t * 0.6;
  const bh = size * 1.8;
  const bx = Math.min(Math.max(x - bw / 2, area.x + t * 0.2), area.x + area.w - bw - t * 0.2);
  const by = y - t * 0.5 - bh + bob;
  ctx.fillStyle = '#fff3dc';
  rr(ctx, bx, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = '#2a1d14';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw / 2, by + bh / 2 + 1);
}

/** Small caption text centred at (x, y) — used for the controls hint. */
export function drawCaption(ctx, area, x, y, text, alpha = 1) {
  const size = Math.max(11, Math.round(area.tile * 0.36));
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,243,220,0.85)';
  ctx.fillText(text, x, y);
  ctx.globalAlpha = 1;
}

/** Full-area fade (level exit) or a centred message panel. */
export function drawFade(ctx, area, a) {
  if (a <= 0) return;
  ctx.fillStyle = `rgba(20,12,6,${Math.min(1, a)})`;
  ctx.fillRect(area.x, area.y, area.w, area.h);
}

export function drawMessage(ctx, area, title, sub) {
  const t = area.tile;
  ctx.fillStyle = 'rgba(20,12,6,0.75)';
  ctx.fillRect(area.x, area.y, area.w, area.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  ctx.font = `800 ${Math.round(t * 1.0)}px system-ui, sans-serif`;
  ctx.fillText(title, area.x + area.w / 2, area.y + area.h * 0.42);
  ctx.font = `600 ${Math.round(t * 0.45)}px system-ui, sans-serif`;
  ctx.fillText(sub, area.x + area.w / 2, area.y + area.h * 0.58);
}

/** Death burst: little shirt-coloured squares flying out. */
export function drawBits(ctx, area, bits) {
  const t = area.tile;
  for (const b of bits) {
    ctx.globalAlpha = Math.max(0, 1 - b.life / b.max);
    ctx.fillStyle = b.color;
    ctx.fillRect(area.x + b.x * t - b.s * t * 0.5, area.y + b.y * t - b.s * t * 0.5, b.s * t, b.s * t);
  }
  ctx.globalAlpha = 1;
}
