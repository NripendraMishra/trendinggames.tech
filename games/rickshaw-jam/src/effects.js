// Small particle effects: dust puffs, crash sparks, win confetti.

const CONFETTI_COLORS = ['#2fa84f', '#f2b705', '#1f8ac0', '#e4572e', '#8e5bd1', '#e83f8a', '#ffffff'];

export const particles = [];

const rnd = (a, b) => a + Math.random() * (b - a);

/** Grey dust behind an auto as it pulls away. */
export function puff(x, y, size, count = 6) {
  for (let i = 0; i < count; i++) {
    particles.push({
      kind: 'puff',
      x,
      y,
      vx: rnd(-1, 1) * size * 1.2,
      vy: rnd(-1, 1) * size * 1.2,
      r: size * rnd(0.12, 0.22),
      grow: size * 0.5,
      life: 0,
      max: rnd(0.35, 0.55),
    });
  }
}

/** Yellow sparks where two autos touch. */
export function sparks(x, y, size, count = 9) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd(-0.3, 0.3);
    const sp = size * rnd(2.5, 4.5);
    particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, len: size * 0.18, life: 0, max: rnd(0.2, 0.32) });
  }
}

/** Confetti falling over the whole screen on a win. */
export function confetti(view, count = 90) {
  for (let i = 0; i < count; i++) {
    particles.push({
      kind: 'confetti',
      x: rnd(0, view.w),
      y: rnd(-view.h * 0.3, -10),
      vx: rnd(-40, 40),
      vy: rnd(120, 320),
      w: rnd(6, 11),
      h: rnd(10, 16),
      rot: rnd(0, Math.PI * 2),
      vrot: rnd(-8, 8),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      life: 0,
      max: rnd(2.2, 3.2),
    });
  }
}

export function clearParticles() {
  particles.length = 0;
}

export function updateParticles(dt) {
  for (const p of particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'puff') {
      p.vx *= 0.9;
      p.vy *= 0.9;
      p.r += p.grow * dt;
    } else if (p.kind === 'spark') {
      p.vx *= 0.85;
      p.vy *= 0.85;
    } else if (p.kind === 'confetti') {
      p.rot += p.vrot * dt;
      p.vx += Math.sin(p.life * 3 + p.rot) * 20 * dt; // flutter
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life >= particles[i].max) particles.splice(i, 1);
}

export function drawParticles(ctx) {
  for (const p of particles) {
    const k = 1 - p.life / p.max;
    if (p.kind === 'puff') {
      ctx.fillStyle = `rgba(225,215,195,${0.55 * k})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      const m = Math.hypot(p.vx, p.vy) || 1;
      ctx.strokeStyle = `rgba(255,214,60,${k})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (p.vx / m) * p.len, p.y - (p.vy / m) * p.len);
      ctx.stroke();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 3);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 1.3)) + 2);
      ctx.restore();
    }
  }
}
