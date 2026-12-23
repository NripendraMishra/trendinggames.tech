// Paper strips that rain over the ground when the player has won. Much the same as in Paintball Brawl.
const PIECES = 170;
const TIME = 7; // seconds it keeps falling
const COLOURS = ['#1746b0', '#4f8dff', '#f4b400', '#ffffff', '#35b558']; // blue: the player's side

export function makeConfetti(canvas) {
  const ctx = canvas.getContext('2d');
  let pieces = [];
  let left = 0;

  function draw(piece) {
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
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      left = TIME;
      pieces = Array.from({ length: PIECES }, (_, i) => ({
        x: Math.random() * innerWidth, y: -Math.random() * innerHeight * 1.2, falls: 160 + Math.random() * 190, sways: Math.random() * 6,
        turn: Math.random() * 6, turns: 2 + Math.random() * 6, size: 8 + Math.random() * 9, colour: COLOURS[i % COLOURS.length],
      }));
    },
    stop() {
      left = 0;
      canvas.hidden = true;
    },
    /** Every picture. */
    update(passed) {
      if (left <= 0) return;
      left -= passed;
      canvas.hidden = left <= 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = Math.min(1, Math.max(0, left));
      for (const piece of pieces) {
        piece.y += piece.falls * passed;
        piece.turn += piece.turns * passed;
        if (piece.y > canvas.height + 20) piece.y = -20;
        draw(piece);
      }
    },
  };
}
