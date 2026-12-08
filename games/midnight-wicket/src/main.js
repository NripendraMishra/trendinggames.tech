import './style.css';
import { createView } from './view.js';
import { drawField, drawNearStumps } from './field.js';
import { drawBatsman } from './batsman.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const screen = { width: 0, height: 0, dpr: 1 };
let time = 0;
let last = performance.now();
let frozenAt = null; // DEV: a fixed time for repeatable screenshots

function resize() {
  screen.dpr = Math.min(window.devicePixelRatio || 1, 2);
  screen.width = window.innerWidth;
  screen.height = window.innerHeight;
  canvas.width = Math.round(screen.width * screen.dpr);
  canvas.height = Math.round(screen.height * screen.dpr);
}

/** Soft hand-held sway (camera study: calm beat = gentle drift, never a shake), in metres. */
function sway(t) {
  return { x: Math.sin(t * 0.37) * 0.04 + Math.sin(t * 0.91) * 0.015, y: Math.sin(t * 0.53 + 1) * 0.03 };
}

function frame(now) {
  time += Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = frozenAt ?? time;
  const view = createView(screen.width, screen.height, sway(t));
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  drawField(ctx, view, t);
  drawBatsman(ctx, view, t);
  drawNearStumps(ctx, view);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__mw = { freeze: (t) => (frozenAt = t), unfreeze: () => (frozenAt = null) };
}
