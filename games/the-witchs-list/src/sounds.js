// What is heard in step 1: the old house, the thief's feet, the doors, the candle, the mistress. Stand-ins; the real sounds come with step 7.
import { createHerSounds } from './her-sounds.js';

const FILES = { door: 'door', house: 'old-house', night: 'night', dress: 'her-dress', breath: 'her-breath-near', heart: 'heart', scream: 'scream' };
const DOOR_FADES = 3.5; // metres after which a door is half as loud
const LOUD = { house: 0.35, night: 0.18, door: 0.55, cupboard: 0.3, cloth: 0.3, walk: 0.16, run: 0.42, strike: 0.5, flare: 0.22, blow: 0.4, sizzle: 0.12 };

/** Returns { start(), pause(), foot(isRunning), door(place, eyes), nook(kind), candle(what), happen(what), step(dt, her) }; the last two: see her-sounds.js. The browser allows no sound before the first click. */
export function createSounds() {
  let context = null;
  let her = null;
  const buffers = new Map();

  async function start() {
    if (context) return context.resume();
    context = new AudioContext();
    await Promise.all(Object.entries(FILES).map(async ([name, file]) => {
      buffers.set(name, await context.decodeAudioData(await (await fetch(`./sounds/${file}.mp3`)).arrayBuffer()));
    }));
    her = createHerSounds(context, buffers);
    play('house', { loud: LOUD.house, isEndless: true });
    play('night', { loud: LOUD.night, isEndless: true });
  }

  function play(name, { loud, isEndless = false, side = 0, pitch = 1 }) {
    const buffer = buffers.get(name);
    if (!buffer) return;
    const source = new AudioBufferSourceNode(context, { buffer, loop: isEndless, playbackRate: pitch });
    source.connect(new GainNode(context, { gain: loud })).connect(new StereoPannerNode(context, { pan: side })).connect(context.destination);
    source.start();
  }

  /** A shoe on old boards: a dull knock with a little scrape on top. */
  function foot(isRunning) {
    if (!context) return;
    const now = context.currentTime;
    const loud = (isRunning ? LOUD.run : LOUD.walk) * (0.8 + 0.4 * Math.random());
    const knock = new OscillatorNode(context, { frequency: 95 + 25 * Math.random() });
    knock.frequency.exponentialRampToValueAtTime(45, now + 0.09);
    const knockGain = new GainNode(context, { gain: loud });
    knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    knock.connect(knockGain).connect(context.destination);
    knock.start(now);
    knock.stop(now + 0.15);
    hiss({ seconds: 0.09, pitch: 480 + 300 * Math.random(), sharp: 0.8, loud: loud * 0.7, shape: (t) => (1 - t) ** 3 });
  }

  /** Noise of one pitch. shape(t): how loud at each time, t from 0 to 1. */
  function hiss({ seconds, pitch, sharp, loud, shape, wait = 0 }) {
    const noise = new AudioBuffer({ length: context.sampleRate * seconds, sampleRate: context.sampleRate });
    noise.getChannelData(0).forEach((_, i, all) => (all[i] = (Math.random() * 2 - 1) * shape(i / all.length)));
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    source.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch, Q: sharp })).connect(new GainNode(context, { gain: loud })).connect(context.destination);
    source.start(context.currentTime + wait);
  }

  const CANDLE = {
    struck() {
      hiss({ seconds: 0.2, pitch: 3400, sharp: 0.9, loud: LOUD.strike, wait: 0.1, shape: (t) => (0.35 + 0.65 * Math.random() ** 3) * Math.sin(Math.PI * t) ** 0.6 });
      hiss({ seconds: 0.55, pitch: 900, sharp: 0.5, loud: LOUD.flare, wait: 0.27, shape: (t) => Math.min(1, t * 9) * (1 - t) ** 2 });
    },
    caught: () => hiss({ seconds: 0.35, pitch: 420, sharp: 0.6, loud: LOUD.flare, shape: (t) => Math.sin(Math.PI * t) ** 2 }),
    blown: () => hiss({ seconds: 0.38, pitch: 950, sharp: 0.45, loud: LOUD.blow, shape: (t) => Math.min(1, t * 6) * (1 - t) ** 1.5 }),
    gone: () => hiss({ seconds: 1.1, pitch: 5200, sharp: 0.7, loud: LOUD.sizzle, shape: (t) => (1 - t) ** 2 * (0.5 + 0.5 * Math.random()) }),
  };

  /** what: as candle.js tells it. */
  const candle = (what) => { if (context && what) CANDLE[what](); };

  /** place: of the door, eyes: { x, z, yaw }. */
  function door(place, eyes) {
    const turn = Math.atan2(-(place.x - eyes.x), -(place.z - eyes.z)) - eyes.yaw;
    const distance = Math.hypot(place.x - eyes.x, place.z - eyes.z);
    play('door', { loud: LOUD.door / (1 + Math.max(0, distance - 1) / DOOR_FADES), side: -0.6 * Math.sin(turn), pitch: 0.94 + 0.12 * Math.random() });
  }

  /** Into a hiding place or out of it: a small door that creaks, or a sleeve along the boards. */
  function nook(kind) {
    if (!context) return;
    if (kind === 'inside') return play('door', { loud: LOUD.cupboard, pitch: 1.5 + 0.15 * Math.random() });
    for (const wait of [0, 0.3, 0.55]) hiss({ seconds: 0.28, pitch: 650 + 250 * Math.random(), sharp: 0.5, loud: LOUD.cloth, wait, shape: (t) => Math.sin(Math.PI * t) ** 2 * (0.6 + 0.4 * Math.random()) });
  }

  return { start, foot, door, nook, candle, happen: (what) => her?.happen(what), step: (dt, state) => her?.step(dt, state), pause: () => context?.suspend() };
}
