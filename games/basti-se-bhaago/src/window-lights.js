// The house windows at night: lit most of the time, then the power fails for a moment - the windows flicker,
// now and then go out altogether, and come back. Plain logic, no Three.js or DOM (the game and the Node checks
// use it); scenery.js has the windows' material, and sound.js the hum and crackle of the failing power.
import { seededRandom } from './random.js';

export const WINDOW_LIGHTS = {
  between: [6, 15], // seconds between flickers, at random: not a beat the player can learn
  flicker: [0.5, 1.5], // seconds a flicker lasts
  blackout: 0.3, // share of flickers in which the windows go out for the whole of it
  blink: [0.04, 0.14], // seconds each blink holds before the next (flicker by flicker, not frame by frame)
  dark: 0.6, // share of blinks that are dark
  dim: 0.15, // brightness of a lit blink while the power fails (linear colour: 0.15 shows as ~0.4)
  off: 0.012, // brightness of a window gone out: a faint glow is left (linear: shows as ~0.1)
};

/** Returns the windows' state: { brightness, flickerLeft, waitLeft, blinkLeft, isBlackout, random }. */
export function createWindowLights() {
  const random = seededRandom(919);
  return { brightness: 1, flickerLeft: 0, waitLeft: between(random, WINDOW_LIGHTS.between), blinkLeft: 0, isBlackout: false, random };
}

/** Moves the windows on by dt seconds. Returns the length in seconds of a flicker that has just begun, or 0. */
export function stepWindowLights(lights, dt) {
  if (lights.flickerLeft > 0) {
    stepFlicker(lights, dt);
    return 0;
  }
  lights.waitLeft -= dt;
  if (lights.waitLeft > 0) return 0;
  lights.flickerLeft = between(lights.random, WINDOW_LIGHTS.flicker);
  lights.isBlackout = lights.random() < WINDOW_LIGHTS.blackout;
  lights.blinkLeft = 0;
  stepFlicker(lights, 0);
  return lights.flickerLeft;
}

function stepFlicker(lights, dt) {
  lights.flickerLeft -= dt;
  if (lights.flickerLeft <= 0) {
    lights.brightness = 1;
    lights.waitLeft = between(lights.random, WINDOW_LIGHTS.between);
    return;
  }
  lights.blinkLeft -= dt;
  if (lights.blinkLeft > 0) return;
  lights.blinkLeft = between(lights.random, WINDOW_LIGHTS.blink);
  const isDark = lights.isBlackout || lights.random() < WINDOW_LIGHTS.dark;
  lights.brightness = isDark ? WINDOW_LIGHTS.off : WINDOW_LIGHTS.dim + (1 - WINDOW_LIGHTS.dim) * lights.random();
}

function between(random, [from, to]) {
  return from + (to - from) * random();
}
