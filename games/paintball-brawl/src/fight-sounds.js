// A sound for everything that happens in the yard, heard from where it happens; what concerns the player at this
// screen also has a clear signal of its own, not from a place.
import { FULL } from './body-paint.js';

const SAME_SOUND_GAP = 0.045; // seconds: ten guns at once must not add up to noise
const STEP_LENGTH = 1.9; // metres
const STEPS_HEARD = 18; // metres: a rival who comes near can be heard
const SOFTEST_LANDING = 4; // m/s

export function createFightSounds(mixer, { tone, noise }) {
  const { cues } = mixer.channels;
  const lastAt = new Map(); // sound → when it last started
  const walked = new Map(); // player → metres since the last step

  const run = (notes, gap, { time = 0.28, volume = 0.4 } = {}) => notes.forEach((from, i) => tone(cues, { wave: 'triangle', from, time, volume, after: i * gap }));

  function playAt(name, spot, start) {
    const now = mixer.context.currentTime;
    if (now - (lastAt.get(name) ?? -1) < SAME_SOUND_GAP) return;
    const out = mixer.inputAt(spot);
    if (!out) return;
    lastAt.set(name, now);
    start(out);
  }

  function pop(out, strength = 1) { // the gun: air and a hollow tube
    const high = 0.94 + Math.random() * 0.12; // never twice quite the same
    tone(out, { from: 640 * high, to: 170, time: 0.075, volume: 0.6 * strength });
    noise(out, { filter: 'bandpass', from: 2600 * high, to: 900, time: 0.05, volume: 0.5 * strength });
  }

  function splat(out) {
    const high = 0.85 + Math.random() * 0.3;
    noise(out, { from: 1700 * high, to: 240, q: 3, time: 0.15, volume: 0.6 });
    tone(out, { from: 360 * high, to: 110, time: 0.09, volume: 0.35 });
  }

  function soak(out) { // a whole body in a new colour
    noise(out, { from: 3000, to: 180, q: 2, time: 0.6, volume: 1 });
    tone(out, { from: 480, to: 70, time: 0.35, volume: 0.8 });
    [0.09, 0.17, 0.26].forEach((after, i) => tone(out, { from: 300 + i * 120, to: 620 + i * 120, time: 0.09, volume: 0.3, after })); // bubbles
  }

  const sounds = {
    shot(event, players, player) {
      const shooter = players[event.player];
      if (shooter === player) pop(mixer.channels.fight, 0.4);
      else playAt('shot', shooter, pop);
    },
    splash({ target, shooter, colour, isStuck, ...spot }, players, player) {
      if (isStuck && target === player.id) {
        tone(cues, { from: 230, to: 80, time: 0.13, volume: 0.7 });
        noise(cues, { from: 1300, to: 260, q: 2, time: 0.14, volume: 0.55 });
      } else playAt('splat', spot, splat);
      // the fuller the rival is of the player's colour, the higher the tick
      if (isStuck && shooter === player.id) tone(cues, { wave: 'triangle', from: 620 + (players[target].paint.shares[colour] / FULL) * 780, time: 0.07, volume: 0.4 });
    },
    joined(event, players, player) {
      playAt('soak', players[event.player], soak);
      if (event.player === player.id) run([587, 494, 392, 494], 0.1);
      else if (event.shooter === player.id) run([587, 740, 880, 1175], 0.075, { volume: 0.45 });
    },
    healed(event, players) {
      playAt('healed', players[event.player], (out) => [523, 659, 784, 1047].forEach((from, i) => tone(out, { from, time: 0.3, volume: 0.5, after: i * 0.08 })));
    },
  };

  function feet(one, before, player) {
    if (!one.isGrounded) {
      if (before.isGrounded && one.vy > 0) playAt('jump', one, (out) => tone(out, { wave: 'triangle', from: 210, to: 430, time: 0.12, volume: 0.35 }));
      return;
    }
    if (one.landing > SOFTEST_LANDING) playAt('landing', one, (out) => tone(out, { from: 130, to: 50, time: 0.13, volume: Math.min(0.9, one.landing / 14) }));
    const metres = (walked.get(one.id) ?? 0) + Math.hypot(one.x - before.x, one.z - before.z);
    walked.set(one.id, metres % STEP_LENGTH);
    if (metres < STEP_LENGTH || Math.hypot(one.x - player.x, one.z - player.z) > STEPS_HEARD) return;
    playAt(one === player ? 'own step' : 'step', one, (out) => noise(out, { from: 700, to: 180, time: 0.06, volume: one === player ? 0.16 : 0.45 }));
  }

  return {
    /** After every simulation step. player: the one at this screen; playersBefore: one step ago. */
    notice(events, players, playersBefore, player) {
      for (const event of events) sounds[event.kind](event, players, player);
      players.forEach((one, i) => feet(one, playersBefore[i], player));
    },
  };
}
