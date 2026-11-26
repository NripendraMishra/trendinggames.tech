// Player movement + tile collision. All units are tiles; (x, y) is the top-left of the player box.

export const PHYS = {
  run: 7.5, // max run speed (tiles/s)
  accelGround: 85,
  accelAir: 50,
  friction: 70, // slow-down on the ground with no input
  gravity: 48,
  jumpSpeed: 15.8, // → ~2.6 tiles high
  jumpCut: 0.45, // releasing jump early keeps this much upward speed (short hop)
  maxFall: 20,
  coyote: 0.1, // can still jump this long after walking off a ledge
  jumpBuffer: 0.12, // a jump pressed this early before landing still counts
};

export function createPlayer(x, y) {
  return {
    x,
    y,
    w: 0.7,
    h: 0.9,
    vx: 0,
    vy: 0,
    onGround: false,
    coyote: 0,
    buffer: 0,
    jumpCut: false,
    face: 1,
    squash: 0, // >0 stretched (jump), <0 squashed (land) — visual only
    runT: 0, // walk-cycle timer for the legs
    justLanded: false,
    justJumped: false,
  };
}

const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));

/**
 * One fixed physics step.
 * input = { left, right, jump, jumpPressed }, solidAt(col, row) → boolean,
 * onBump(col, row) → optional, called for each solid cell the player runs or jumps into.
 */
export function stepPlayer(p, input, dt, solidAt, onBump) {
  p.justLanded = false;
  p.justJumped = false;

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir) p.face = dir;
  const accel = dir ? (p.onGround ? PHYS.accelGround : PHYS.accelAir) : p.onGround ? PHYS.friction : PHYS.accelAir * 0.4;
  p.vx = approach(p.vx, dir * PHYS.run, accel * dt);

  if (input.jumpPressed) p.buffer = PHYS.jumpBuffer;
  p.coyote = p.onGround ? PHYS.coyote : p.coyote - dt;
  p.buffer -= dt;
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -PHYS.jumpSpeed;
    p.buffer = 0;
    p.coyote = 0;
    p.onGround = false;
    p.jumpCut = false;
    p.squash = 1;
    p.justJumped = true;
  }
  if (!input.jump && p.vy < 0 && !p.jumpCut) {
    p.vy *= PHYS.jumpCut;
    p.jumpCut = true;
  }
  p.vy = Math.min(p.vy + PHYS.gravity * dt, PHYS.maxFall);

  // move X, resolve against tiles
  p.x += p.vx * dt;
  forEachSolid(p, solidAt, onBump, (c) => {
    if (p.vx > 0) p.x = c - p.w;
    else if (p.vx < 0) p.x = c + 1;
    p.vx = 0;
  });

  // move Y, resolve against tiles
  const wasGround = p.onGround;
  p.onGround = false;
  p.y += p.vy * dt;
  forEachSolid(p, solidAt, onBump, (c, r) => {
    if (p.vy > 0) {
      p.y = r - p.h;
      p.onGround = true;
    } else if (p.vy < 0) {
      p.y = r + 1;
    }
    p.vy = 0;
  });
  if (p.onGround && !wasGround) {
    p.justLanded = true;
    p.squash = -0.8;
  }

  p.squash *= Math.exp(-dt * 12);
  if (p.onGround && Math.abs(p.vx) > 0.5) p.runT += dt * Math.abs(p.vx);
}

/** Calls hit(col, row) for every solid tile overlapping the player box. */
function forEachSolid(p, solidAt, onBump, hit) {
  const e = 1e-6;
  const c0 = Math.floor(p.x);
  const c1 = Math.floor(p.x + p.w - e);
  const r0 = Math.floor(p.y);
  const r1 = Math.floor(p.y + p.h - e);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (solidAt(c, r)) {
        onBump?.(c, r);
        hit(c, r);
        return; // one resolve per axis is enough at these step sizes
      }
    }
  }
}
