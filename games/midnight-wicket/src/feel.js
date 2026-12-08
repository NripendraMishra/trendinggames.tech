// The game feel after each ball: a short hit-stop and a camera kick on a good shot, a white flash on a six, a
// red edge and a little slow motion when a wicket falls. Camera study: the kick is an impulse that dies away
// fast (action beat), then the calm sway takes over again.
import { COL } from './theme.js';

const HIT_STOP = { six: 0.07, four: 0.05 }; // seconds the sim holds still at the moment of contact
const KICK = { six: 0.07, four: 0.045, two: 0.02, one: 0.015, bowled: 0.03 }; // metres of camera jolt
const KICK_DECAY = 0.12; // seconds for the jolt to fade to a third
const FLASH_TIME = 0.35;
const OUT_TIME = 1.6; // the red edge after a wicket
const SLOW_TIME = 0.6; // slow motion after a wicket
const SLOW_RATE = 0.4;

export function createFeel() {
  return { hitStop: 0, kick: 0, kickAge: 0, flash: 0, outAge: OUT_TIME, slow: 0 };
}

/** A 'result' event from the sim: what this ball should feel like. */
export function feelResult(feel, event) {
  feel.hitStop = HIT_STOP[event.kind] ?? 0;
  if (KICK[event.kind]) {
    feel.kick = KICK[event.kind];
    feel.kickAge = 0;
  }
  if (event.kind === 'six') feel.flash = FLASH_TIME;
  if (event.isOut) {
    feel.outAge = 0;
    feel.slow = SLOW_TIME;
  }
}

export function updateFeel(feel, dt) {
  feel.hitStop = Math.max(0, feel.hitStop - dt);
  feel.kickAge += dt;
  feel.flash = Math.max(0, feel.flash - dt);
  feel.outAge = Math.min(OUT_TIME, feel.outAge + dt);
  feel.slow = Math.max(0, feel.slow - dt);
}

/** How fast the sim runs now: 0 during the hit-stop, slower after a wicket. */
export function simRate(feel) {
  if (feel.hitStop > 0) return 0;
  return feel.slow > 0 ? SLOW_RATE : 1;
}

/** The camera jolt now, in metres (added to the hand-held sway): a fast, fading wobble. */
export function kickOffset(feel) {
  const fade = feel.kick * Math.exp(-feel.kickAge / KICK_DECAY);
  return { x: fade * Math.sin(feel.kickAge * 70) * 0.6, y: fade * Math.cos(feel.kickAge * 55) };
}

/** The flash and the red edge, over the whole picture. */
export function drawFeel(ctx, width, height, feel) {
  if (feel.flash > 0) {
    ctx.fillStyle = `${COL.flash}${(feel.flash / FLASH_TIME) * 0.35})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (feel.outAge < OUT_TIME) {
    const strength = 1 - feel.outAge / OUT_TIME;
    const edge = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.75);
    edge.addColorStop(0, `${COL.outEdge}0)`);
    edge.addColorStop(1, `${COL.outEdge}${0.75 * strength})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
  }
}
