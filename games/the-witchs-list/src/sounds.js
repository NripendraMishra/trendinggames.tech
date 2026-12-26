// What is heard in step 1: the old house, the thief's feet, the doors, the candle, the mistress. Stand-ins; the real sounds come with step 7.
import { createHerSounds } from './her-sounds.js';

const FILES = { door: 'door', house: 'old-house', night: 'night', dress: 'her-dress', breath: 'her-breath-near', heart: 'heart', scream: 'scream', laugh: 'witch-laugh' };
const DOOR_FADES = 3.5; // metres after which a door is half as loud
const HEAVIER = 0.7; // so much louder the feet are with a full bag
const LOUD = { house: 0.35, night: 0.18, door: 0.55, cupboard: 0.3, cloth: 0.3, walk: 0.16, run: 0.42, strike: 0.5, flare: 0.22, blow: 0.4, sizzle: 0.12, metal: 0.11, wood: 0.35, paper: 0.3, whisper: 0.2, throwing: 0.16, landing: 0.5, slam: 2.2, laugh: 0.9, bite: 0.8, near: 0.45, passes: 0.8, burns: 0.9, takes: 0.75 };
const LAUGH = { far: 0.13, dull: [700, 9000], deep: 0.86 }; // from far away: how loud, beside right here; dull: hertz, far and here

/** Returns { start(), pause(), setLoudness(share): of everything, 0 to 1, sample(): lets one hear how loud that is, while the game is paused too, foot(isRunning, fullness), throwing(), landed(size, distance), door(place, eyes), slam(), mainDoor(), laugh({ near, side }), face(), bite(), near(), passes(), burns(id), takes(), nook(kind), find(what), candle(what), happen(what), cry(thefts), step(dt, her) }; the last three: see her-sounds.js. The browser allows no sound before the first click. */
export function createSounds() {
  let context = null;
  let out = null; // everything goes through it
  let loudness = 1;
  let her = null;
  const buffers = new Map();

  async function start() {
    if (context) return context.resume();
    context = new AudioContext();
    out = new GainNode(context, { gain: loudness });
    out.connect(context.destination);
    await Promise.all(Object.entries(FILES).map(async ([name, file]) => {
      buffers.set(name, await context.decodeAudioData(await (await fetch(`./sounds/${file}.mp3`)).arrayBuffer()));
    }));
    her = createHerSounds(context, out, buffers);
    play('house', { loud: LOUD.house, isEndless: true });
    play('night', { loud: LOUD.night, isEndless: true });
  }

  function setLoudness(share) {
    loudness = share;
    if (out) out.gain.value = share;
  }

  /** Beside the rest: that stands still while the player is on the menu. */
  function sample() {
    const door = new Audio(`./sounds/${FILES.door}.mp3`);
    door.volume = LOUD.door * loudness;
    door.play().catch(() => {}); // no matter, it is only to try it
  }

  function play(name, { loud, isEndless = false, side = 0, pitch = 1 }) {
    const buffer = buffers.get(name);
    if (!buffer) return;
    const source = new AudioBufferSourceNode(context, { buffer, loop: isEndless, playbackRate: pitch });
    source.connect(new GainNode(context, { gain: loud })).connect(new StereoPannerNode(context, { pan: side })).connect(out);
    source.start();
  }

  /** A shoe on old boards: a dull knock with a little scrape on top; the fuller the bag, the heavier, and what is in it clinks. */
  function foot(isRunning, fullness) {
    if (!context) return;
    const now = context.currentTime;
    const loud = (isRunning ? LOUD.run : LOUD.walk) * (0.8 + 0.4 * Math.random()) * (1 + HEAVIER * fullness);
    const knock = new OscillatorNode(context, { frequency: 95 + 25 * Math.random() });
    knock.frequency.exponentialRampToValueAtTime(45, now + 0.09);
    const knockGain = new GainNode(context, { gain: loud });
    knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    knock.connect(knockGain).connect(out);
    knock.start(now);
    knock.stop(now + 0.15);
    hiss({ seconds: 0.09, pitch: 480 + 300 * Math.random(), sharp: 0.8, loud: loud * 0.7, shape: (t) => (1 - t) ** 3 });
    if (fullness > 0) ring([1500 + 900 * Math.random(), 2600 + 1500 * Math.random()], 0.04 + 0.05 * Math.random(), LOUD.metal * fullness * (isRunning ? 0.9 : 0.4), 0.14);
  }

  /** Noise of one pitch. shape(t): how loud at each time, t from 0 to 1. */
  function hiss({ seconds, pitch, sharp, loud, shape, wait = 0 }) {
    const noise = new AudioBuffer({ length: context.sampleRate * seconds, sampleRate: context.sampleRate });
    noise.getChannelData(0).forEach((_, i, all) => (all[i] = (Math.random() * 2 - 1) * shape(i / all.length)));
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    source.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch, Q: sharp })).connect(new GainNode(context, { gain: loud })).connect(out);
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

  /** The main door falls shut behind the thief. */
  function slam() {
    if (!context) return;
    play('door', { loud: LOUD.door, pitch: 0.62 });
    hiss({ seconds: 0.5, pitch: 75, sharp: 0.7, loud: LOUD.slam, shape: (t) => (1 - t) ** 5 });
    hiss({ seconds: 0.16, pitch: 420, sharp: 0.6, loud: LOUD.slam * 0.4, shape: (t) => (1 - t) ** 4 });
    ring([520, 830], 0.32, LOUD.metal, 0.12); // the bolt
    hiss({ seconds: 0.09, pitch: 300, sharp: 1.2, loud: LOUD.wood, wait: 0.32, shape: (t) => (1 - t) ** 4 });
  }

  /** The witch laughs. near: 0 far away in the house to 1 before the thief's face, side: -1 left to 1. */
  function laugh({ near, side }) {
    const buffer = buffers.get('laugh');
    if (!buffer) return;
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: LAUGH.deep + 0.14 * near });
    source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: LAUGH.dull[0] * (LAUGH.dull[1] / LAUGH.dull[0]) ** near }))
      .connect(new GainNode(context, { gain: LOUD.laugh * (LAUGH.far + (1 - LAUGH.far) * near ** 1.5) }))
      .connect(new StereoPannerNode(context, { pan: side })).connect(out);
    source.start();
  }

  /** Her face comes out of the dark: a blow in the chest, and her laugh. */
  function face() {
    if (!context) return;
    hiss({ seconds: 0.7, pitch: 62, sharp: 0.7, loud: LOUD.slam, shape: (t) => (1 - t) ** 4 });
    ring([311, 329, 466, 494], 0, LOUD.metal * 1.4, 1.3);
    laugh({ near: 1, side: 0 });
  }

  function bite() {
    if (!context) return;
    play('scream', { loud: LOUD.bite, pitch: 0.66 });
    hiss({ seconds: 0.5, pitch: 70, sharp: 0.7, loud: LOUD.slam, shape: (t) => (1 - t) ** 5 });
  }

  /** The mistress stands right behind the thief. */
  function near() {
    if (!context) return;
    play('breath', { loud: LOUD.near, side: 0.25, pitch: 0.92 });
    play('heart', { loud: LOUD.near });
  }

  /** She glides past them, on the side without the candle, out of the house. */
  function passes() {
    play('dress', { loud: LOUD.passes, side: -0.45, pitch: 0.95 });
  }

  /** One of the four things goes up in the flame. */
  function burns(id) {
    if (!context) return;
    hiss({ seconds: 0.9, pitch: 320, sharp: 0.5, loud: LOUD.burns, shape: (t) => Math.min(1, t * 8) * (1 - t) ** 2 });
    hiss({ seconds: 1.1, pitch: 3600, sharp: 0.8, loud: LOUD.burns * 0.25, shape: (t) => (1 - t) * Math.random() ** 6 }); // it crackles
    if (id === 'ring') ring([523, 787, 1174], 0.05, LOUD.metal * 1.5, 1.6);
  }

  /** The mistress takes the witch: two screams, and then nothing. */
  function takes() {
    if (!context) return;
    play('scream', { loud: LOUD.takes, pitch: 0.62 });
    play('scream', { loud: LOUD.takes * 0.6, pitch: 0.95 });
    hiss({ seconds: 1.4, pitch: 180, sharp: 0.5, loud: LOUD.slam * 0.5, shape: (t) => Math.sin(Math.PI * t) ** 2 }); // a gust
  }

  /** The leaves of the main door swing open. */
  function mainDoor() {
    if (!context) return;
    FINDS.unlocked();
    play('door', { loud: LOUD.door, pitch: 0.55 });
  }

  /** Into a hiding place or out of it: a small door that creaks, or a sleeve along the boards. */
  function nook(kind) {
    if (!context) return;
    if (kind === 'inside') return play('door', { loud: LOUD.cupboard, pitch: 1.5 + 0.15 * Math.random() });
    for (const wait of [0, 0.3, 0.55]) hiss({ seconds: 0.28, pitch: 650 + 250 * Math.random(), sharp: 0.5, loud: LOUD.cloth, wait, shape: (t) => Math.sin(Math.PI * t) ** 2 * (0.6 + 0.4 * Math.random()) });
  }

  /** Small and hard: a key, a ring, a lock. pitches: of what rings in it. */
  function ring(pitches, wait = 0, loud = LOUD.metal, seconds = 0.28) {
    const at = context.currentTime + wait;
    for (const pitch of pitches) {
      const note = new OscillatorNode(context, { frequency: pitch * (0.98 + 0.04 * Math.random()) });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(loud, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      note.connect(gain).connect(out);
      note.start(at);
      note.stop(at + seconds);
    }
  }
  const knock = (wait, pitch = 260, loud = LOUD.wood) => hiss({ seconds: 0.08, pitch, sharp: 1.4, loud, wait, shape: (t) => (1 - t) ** 4 });
  const jingle = () => [0, 0.07, 0.19].forEach((wait, i) => ring([2350 + 310 * i, 3890 - 240 * i], wait));
  const rustle = () => [0, 0.16, 0.36].forEach((wait) => hiss({ seconds: 0.22, pitch: 2600 + 900 * Math.random(), sharp: 0.6, loud: LOUD.paper, wait, shape: (t) => Math.sin(Math.PI * t) * Math.random() ** 2 }));

  function throwing() {
    if (context) hiss({ seconds: 0.3, pitch: 700, sharp: 0.6, loud: LOUD.throwing, shape: (t) => Math.sin(Math.PI * t) ** 2 });
  }

  /** What was thrown hits the boards, and jumps once or twice. size: see loot.js, distance: metres to the thief. */
  function landed(size, distance) {
    if (!context) return;
    const loud = (LOUD.landing * (0.4 + 0.2 * size)) / (1 + distance / DOOR_FADES);
    [0, 0.16, 0.26].forEach((wait, i) => {
      knock(wait, 420 - 90 * size, loud / (1 + 1.4 * i));
      ring([2900 / size, 4300 / size, 6100 / size], wait, (loud * 0.35) / (1 + i), 0.25 + 0.15 * size);
    });
  }

  const FINDS = {
    clock: () => play('door', { loud: LOUD.cupboard, pitch: 1.7 }),
    drawer() {
      hiss({ seconds: 0.7, pitch: 380, sharp: 0.9, loud: LOUD.wood, shape: (t) => Math.sin(Math.PI * t) ** 0.7 * (0.5 + 0.5 * Math.random()) });
      knock(0.68);
    },
    diary: rustle,
    comb: rustle,
    doll() {
      rustle();
      jingle();
    },
    ring: () => ring([3120, 4980], 0.05, LOUD.metal, 0.7),
    valuable() {
      ring([1870, 2790, 4120], 0, LOUD.metal * 0.8, 0.45);
      rustle();
    },
    sack() {
      rustle();
      jingle();
    },
    matches: () => [0, 0.06, 0.15, 0.21].forEach((wait) => knock(wait, 1500 + 700 * Math.random(), LOUD.wood * 0.6)),
    locked: () => [0, 0.13, 0.34].forEach((wait) => { knock(wait, 330); ring([1430, 2210], wait, LOUD.metal * 0.5, 0.07); }),
    unlocked() {
      ring([1650, 2480], 0, LOUD.metal * 0.6, 0.08);
      knock(0.17, 520);
      ring([980, 1710], 0.17, LOUD.metal, 0.12);
    },
    whisper: () => [0, 0.17, 0.42, 0.55, 0.86, 1.02].forEach((wait) => hiss({ seconds: 0.2, pitch: 1800 + 2600 * Math.random(), sharp: 1.6, loud: LOUD.whisper, wait, shape: (t) => Math.sin(Math.PI * t) ** 1.5 })),
  };

  /** what: a thing or a case of the chain (see finds.js), 'valuable', 'matches', 'sack', 'locked', 'unlocked' or 'whisper'. */
  const find = (what) => { if (context) (FINDS[what] ?? jingle)(); };

  return { start, setLoudness, sample, foot, throwing, landed, door, slam, mainDoor, laugh: (from) => { if (context) laugh(from); }, face, bite, near, passes, burns, takes, nook, find, candle, happen: (what) => her?.happen(what), cry: (thefts) => her?.cry(thefts), step: (dt, state) => her?.step(dt, state), pause: () => context?.suspend() };
}
