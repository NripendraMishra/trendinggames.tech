// Paper strips raining over the page when the player wins. The same as in Boxyard Brawl.
import { THEME } from './theme.js';

const PIECES = 170;
const TIME = 7; // seconds it keeps falling

export function createConfetti() {
  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  let pieces = [];
  let left = 0;

  function drawPiece(piece) {
    ctx.save();
    ctx.translate(piece.x + Math.sin(piece.turn * 0.6 + piece.sways) * 26, piece.y);
    ctx.rotate(piece.turn);
    ctx.scale(1, Math.cos(piece.turn * 1.7)); // tumbling paper
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 3, piece.size, piece.size * 0.66);
    ctx.restore();
  }

  return {
    start() {
      canvas.hidden = false;
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      left = TIME;
      pieces = Array.from({ length: PIECES }, (_, i) => ({
        x: Math.random() * innerWidth, y: -Math.random() * innerHeight * 1.2, falls: 160 + Math.random() * 190, sways: Math.random() * 6,
        turn: Math.random() * 6, turns: 2 + Math.random() * 6, size: 8 + Math.random() * 9, colour: THEME.flags[i % THEME.flags.length],
      }));
    },
    stop() {
      left = 0;
      canvas.hidden = true;
    },
    step(dt) {
      if (left <= 0) return;
      left -= dt;
      canvas.hidden = left <= 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = Math.min(1, Math.max(0, left));
      for (const piece of pieces) {
        piece.y += piece.falls * dt;
        piece.turn += piece.turns * dt;
        if (piece.y > canvas.height + 20) piece.y = -20;
        drawPiece(piece);
      }
    },
  };
}
