// What is heard in step 1: the old house, the thief's feet, the doors. Stand-ins; the real sounds come with step 7.
const FILES = { door: 'door', house: 'old-house', night: 'night' };
const LOUD = { house: 0.35, night: 0.18, door: 0.55, walk: 0.16, run: 0.42 };

/** Returns { start(), pause(), foot(isRunning), door(place, eyes) }. The browser allows no sound before the first click. */
export function createSounds() {
  let context = null;
  const buffers = new Map();

  async function start() {
    if (context) return context.resume();
    context = new AudioContext();
    await Promise.all(Object.entries(FILES).map(async ([name, file]) => {
      buffers.set(name, await context.decodeAudioData(await (await fetch(`./sounds/${file}.mp3`)).arrayBuffer()));
    }));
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
    const noise = new AudioBuffer({ length: context.sampleRate * 0.09, sampleRate: context.sampleRate });
    noise.getChannelData(0).forEach((_, i, all) => (all[i] = (Math.random() * 2 - 1) * (1 - i / all.length) ** 3));
    const scrape = new AudioBufferSourceNode(context, { buffer: noise });
    scrape.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: 480 + 300 * Math.random(), Q: 0.8 })).connect(new GainNode(context, { gain: loud * 0.7 })).connect(context.destination);
    scrape.start(now);
  }

  /** place: of the door, eyes: { x, z, yaw }. */
  function door(place, eyes) {
    const turn = Math.atan2(-(place.x - eyes.x), -(place.z - eyes.z)) - eyes.yaw;
    play('door', { loud: LOUD.door, side: -0.6 * Math.sin(turn), pitch: 0.94 + 0.12 * Math.random() });
  }

  return { start, foot, door, pause: () => context?.suspend() };
}
