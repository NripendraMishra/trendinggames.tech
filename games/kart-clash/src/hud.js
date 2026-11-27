// The HUD: name tags and HP bars over the karts (world space), and on screen the clock, the leaderboard,
// the player's place, HP and power-up, the knockout feed, the countdown, big messages and the results card.
// (The full title / garage / results screens come later; this card is the match's own end.)
import { COL, TXT } from './theme.js';
import { HP, ITEMS } from './sim.js';
import { MATCH_TIME, WIN_PLACES, standings } from './match.js';
import { drawItemIcon } from './pickups.js';
import { ARENAS } from './arena.js';

const TAU = Math.PI * 2;
const kartCol = (k) => COL.kartColors[k.color % COL.kartColors.length];
const hpCol = (hp) => (hp > 60 ? COL.hpGood : hp > 30 ? COL.hpMid : COL.hpLow);

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(h / 2, 14));
  ctx.fill();
}

function text(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.textShadow;
  ctx.fillText(s, x + size * 0.06, y + size * 0.08);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Over each kart in world space: a name and an HP bar; the player gets YOU and an arrow. */
export function drawTags(ctx, world, t) {
  for (const k of world.karts) {
    if (k.out > 0) continue;
    const me = k.id === 0;
    const y = k.y - 52;
    ctx.globalAlpha = k.ghost > 0 ? 0.6 : 1;
    // HP bar
    const w = 46, h = 6;
    ctx.fillStyle = COL.hpBack;
    ctx.beginPath();
    ctx.roundRect(k.x - w / 2 - 1.5, y + 8, w + 3, h + 3, 4);
    ctx.fill();
    ctx.fillStyle = hpCol(k.hp);
    ctx.beginPath();
    ctx.roundRect(k.x - w / 2, y + 9.5, Math.max(0, (w * k.hp) / HP), h, 3);
    ctx.fill();
    // name
    text(ctx, me ? TXT.you : k.name, k.x, y - 4, 15, me ? COL.you : COL.text);
    if (me) {
      const b = Math.sin(t * 6) * 2;
      ctx.fillStyle = COL.you;
      ctx.beginPath();
      ctx.moveTo(k.x - 7, y - 24 + b);
      ctx.lineTo(k.x + 7, y - 24 + b);
      ctx.lineTo(k.x, y - 16 + b);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

/** A ring on the ground round the player's kart, so it is easy to find in a crowd. */
export function drawYouRing(ctx, k, t) {
  if (k.out > 0) return;
  ctx.strokeStyle = COL.you;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(k.x, k.y, 40, t * 1.5, t * 1.5 + TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

const fmtTime = (s) => {
  const c = Math.ceil(s);
  return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`;
};

/** Everything on screen. ui = { w, h }, m = the match, fx for the hurt flash, time = clock for pulses. */
export function drawHud(ctx, ui, m, fx, time) {
  const { w, h } = ui;
  const u = Math.max(0.7, Math.min(1.4, Math.min(w, h) / 720));
  const world = m.world, me = m.player;
  const st = standings(m);
  const place = st.indexOf(me) + 1;

  // hurt flash: red at the edges
  if (fx.hurt > 0.02) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, COL.hurt + '0)');
    g.addColorStop(1, COL.hurt + (fx.hurt * 0.45).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // clock (top centre): yellow in the last 30 s, red and pulsing in the last 10
  const tl = m.time;
  const clockCol = tl <= 10 ? COL.hpLow : tl <= 30 ? COL.hpMid : COL.text;
  const pulse = tl <= 10 && m.phase === 'race' ? 1 + 0.08 * Math.max(0, Math.sin(time * TAU)) : 1;
  pill(ctx, w / 2 - 62 * u, 12 * u, 124 * u, 44 * u, COL.panel);
  text(ctx, fmtTime(tl), w / 2, 34 * u, 28 * u * pulse, clockCol);

  // player's place (top left)
  pill(ctx, 12 * u, 12 * u, 168 * u, 66 * u, COL.panel);
  const good = place <= WIN_PLACES;
  text(ctx, TXT.place[place - 1], 26 * u, 36 * u, 30 * u, good ? COL.win : COL.text, 'left', 900);
  text(ctx, `/ ${world.karts.length}`, 26 * u + ctx.measureText(TXT.place[place - 1]).width + 6 * u, 39 * u, 17 * u, COL.textDim, 'left', 700);
  text(ctx, `${me.ko} ${TXT.kos}`, 166 * u, 36 * u, 20 * u, COL.you, 'right', 800);
  text(ctx, TXT.winRule, 26 * u, 64 * u, 12 * u, COL.textDim, 'left', 600);

  // leaderboard (top right)
  const rows = st.length, rh = 23 * u, lw = 196 * u;
  const lx = w - lw - 12 * u, ly = 12 * u;
  pill(ctx, lx, ly, lw, rh * rows + 14 * u, COL.panel);
  for (let i = 0; i < rows; i++) {
    const k = st[i];
    const y = ly + 7 * u + rh * i + rh / 2;
    if (k === me) pill(ctx, lx + 4 * u, y - rh / 2 + 1, lw - 8 * u, rh - 2, COL.panelHi);
    if (i === WIN_PLACES) {
      ctx.fillStyle = COL.panelLine;
      ctx.fillRect(lx + 10 * u, y - rh / 2, lw - 20 * u, 1.5);
    }
    text(ctx, String(i + 1), lx + 18 * u, y, 13 * u, COL.textDim, 'center', 700);
    ctx.fillStyle = kartCol(k);
    ctx.beginPath();
    ctx.arc(lx + 38 * u, y, 6 * u, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = k.out > 0 ? 0.5 : 1;
    text(ctx, k === me ? TXT.you : k.name, lx + 52 * u, y, 14 * u, k === me ? COL.you : COL.text, 'left', 700);
    ctx.globalAlpha = 1;
    text(ctx, String(k.ko), lx + lw - 16 * u, y, 15 * u, COL.text, 'right', 800);
  }

  // knockout feed under the leaderboard
  let fy = ly + rh * rows + 32 * u;
  const recent = m.feed.filter((f) => world.t - f.t < 4).slice(-4);
  for (const f of recent) {
    const a = Math.min(1, (4 - (world.t - f.t)) / 0.6);
    ctx.globalAlpha = a;
    const vic = world.karts[f.kart];
    const by = f.by >= 0 ? world.karts[f.by] : null;
    ctx.font = `700 ${13 * u}px system-ui, sans-serif`;
    const s1 = by ? (by === me ? TXT.you : by.name) : '';
    const s2 = vic === me ? TXT.you : vic.name;
    const wv = ctx.measureText(s2).width;
    const wb = ctx.measureText(s1).width;
    const tw = wb + wv + 34 * u;
    pill(ctx, w - 12 * u - tw - 12 * u, fy - 12 * u, tw + 12 * u, 24 * u, COL.panel);
    let x = w - 18 * u - tw;
    if (by) {
      text(ctx, s1, x, fy, 13 * u, kartCol(by), 'left', 700);
      x += wb + 6 * u;
    }
    // a little crash star
    ctx.fillStyle = COL.hitSpark;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 ? 3.2 : 8) * u, ang = (i / 10) * TAU - Math.PI / 2;
      ctx.lineTo(x + 9 * u + Math.cos(ang) * r, fy + Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    text(ctx, s2, x + 22 * u, fy, 13 * u, kartCol(vic), 'left', 700);
    ctx.globalAlpha = 1;
    fy += 28 * u;
  }

  // HP and power-up (bottom left)
  const bx = 14 * u, by = h - 92 * u;
  pill(ctx, bx, by, 300 * u, 78 * u, COL.panel);
  // item slot
  const sx = bx + 12 * u, sy = by + 9 * u, ss = 60 * u;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeStyle = COL.panelLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(sx, sy, ss, ss, 10 * u);
  ctx.fill();
  ctx.stroke();
  if (me.item && me.out <= 0) {
    const rolling = world.t < me.itemReady;
    const it = rolling ? ITEMS[Math.floor(time * 14) % ITEMS.length] : me.item;
    const pop = rolling ? 0.85 : 1 + 0.06 * Math.sin(time * 6);
    drawItemIcon(ctx, it, sx + ss / 2, sy + ss / 2, ss * 0.72 * pop);
    if (!rolling) {
      pill(ctx, sx + ss - 16 * u, sy + ss - 16 * u, 22 * u, 22 * u, COL.you);
      text(ctx, 'E', sx + ss - 5 * u, sy + ss - 5 * u, 13 * u, '#1b1c1f', 'center', 900);
    }
  }
  // HP bar
  const hx = sx + ss + 14 * u, hw = 200 * u;
  text(ctx, me.item && me.out <= 0 && world.t >= me.itemReady ? TXT.items[me.item] : 'HP', hx, by + 22 * u, 14 * u, COL.textDim, 'left', 700);
  ctx.fillStyle = COL.hpBack;
  ctx.beginPath();
  ctx.roundRect(hx, by + 38 * u, hw, 20 * u, 10 * u);
  ctx.fill();
  const hp = Math.max(0, me.hp);
  if (hp > 0) {
    ctx.fillStyle = hpCol(hp);
    ctx.beginPath();
    ctx.roundRect(hx + 2, by + 38 * u + 2, Math.max(8, (hw - 4) * (hp / HP)), 20 * u - 4, 8 * u);
    ctx.fill();
  }
  text(ctx, `${Math.ceil(hp)}`, hx + hw - 10 * u, by + 48 * u, 13 * u, COL.text, 'right', 800);

  // big messages in the middle
  const cx = w / 2, cy = h * 0.36;
  if (m.phase === 'count') {
    const n = Math.ceil(m.count);
    const f = m.count - Math.floor(m.count); // 1 -> 0 within each second
    text(ctx, String(n), cx, cy, 120 * u * (1 + 0.35 * f * f), COL.you, 'center', 900);
    const no = ARENAS.indexOf(world.arena) + 1;
    text(ctx, `${TXT.arena} ${no} · ${world.arena.name}`, cx, cy - 104 * u, 30 * u, COL.text, 'center', 800);
  } else if (m.phase === 'race') {
    const since = MATCH_TIME - m.time;
    if (since < 0.9) text(ctx, TXT.go, cx, cy, 110 * u * (1 + 0.3 * (1 - since / 0.9)), COL.win, 'center', 900);
    // the player's own knockouts and wreck
    const mine = m.feed.filter((f) => world.t - f.t < 1.6 && (f.by === 0 || f.kart === 0));
    const last = mine[mine.length - 1];
    if (me.out > 0) {
      const by = last && last.kart === 0 && last.by >= 0 ? world.karts[last.by] : null;
      text(ctx, TXT.wrecked, cx, cy, 64 * u, COL.lose, 'center', 900);
      if (by) text(ctx, `${TXT.by} ${by.name}`, cx, cy + 50 * u, 24 * u, kartCol(by), 'center', 800);
      text(ctx, `${TXT.backIn} ${Math.ceil(me.out)}`, cx, cy + 86 * u, 20 * u, COL.text, 'center', 700);
    } else if (last && last.by === 0) {
      const age = world.t - last.t;
      const s = 1 + 0.4 * Math.max(0, 1 - age / 0.25);
      ctx.globalAlpha = Math.min(1, (1.6 - age) / 0.4);
      text(ctx, TXT.ko, cx, cy, 60 * u * s, COL.you, 'center', 900);
      text(ctx, `+1  ${world.karts[last.kart].name}`, cx, cy + 48 * u, 24 * u, COL.text, 'center', 800);
      ctx.globalAlpha = 1;
    }
  } else if (m.phase === 'end') {
    const since = world.t - m.endAt;
    if (since < 1.4) text(ctx, TXT.timeUp, cx, cy, 100 * u * (1 + 0.3 * Math.max(0, 1 - since / 0.3)), COL.you, 'center', 900);
    else drawResults(ctx, ui, m, u, Math.min(1, (since - 1.4) / 0.35));
  }
}

function drawResults(ctx, ui, m, u, a) {
  const { w, h } = ui;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, w, h);
  const st = m.result;
  const me = m.player;
  const place = st.indexOf(me) + 1;
  const won = place <= WIN_PLACES;
  const pw = Math.min(w - 24, 440 * u), rh = 30 * u;
  const ph = 150 * u + rh * st.length;
  const px = w / 2 - pw / 2, py = Math.max(10, h / 2 - ph / 2 - 10 * u * (1 - a));
  pill(ctx, px, py, pw, ph, COL.panel);
  text(ctx, won ? TXT.win : TXT.lost, w / 2, py + 38 * u, 40 * u, won ? COL.win : COL.lose, 'center', 900);
  text(ctx, `${TXT.place[place - 1]} · ${me.ko} ${TXT.kos} · ${TXT.winRule}`, w / 2, py + 72 * u, 14 * u, COL.textDim, 'center', 600);
  for (let i = 0; i < st.length; i++) {
    const k = st[i];
    const y = py + 100 * u + rh * i + rh / 2;
    if (k === me) pill(ctx, px + 10 * u, y - rh / 2 + 2, pw - 20 * u, rh - 4, COL.panelHi);
    if (i === WIN_PLACES) {
      ctx.fillStyle = COL.panelLine;
      ctx.fillRect(px + 16 * u, y - rh / 2, pw - 32 * u, 1.5);
    }
    text(ctx, TXT.place[i], px + 26 * u, y, 15 * u, i < WIN_PLACES ? COL.you : COL.textDim, 'left', 800);
    ctx.fillStyle = kartCol(k);
    ctx.beginPath();
    ctx.arc(px + 82 * u, y, 7 * u, 0, TAU);
    ctx.fill();
    text(ctx, k === me ? TXT.you : k.name, px + 98 * u, y, 16 * u, k === me ? COL.you : COL.text, 'left', 700);
    text(ctx, `${k.wrecks} ${TXT.wrecks}`, px + pw - 90 * u, y, 13 * u, COL.textDim, 'right', 600);
    text(ctx, `${k.ko} ${TXT.kos}`, px + pw - 22 * u, y, 16 * u, COL.text, 'right', 800);
  }
  text(ctx, TXT.again, w / 2, py + ph - 26 * u, 15 * u, COL.text, 'center', 700);
  ctx.globalAlpha = 1;
}
