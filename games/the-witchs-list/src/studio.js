// The simple ways to make something heard: a recording, a hiss, a ring. All of it echoes a little, as in an empty house.
const ECHO = { seconds: 1.3, dull: 2400, dies: 6.5, changes: 0.4 }; // dies: higher is sooner
/** The loud is pressed down and the quiet comes up: a scream does not hurt, and a step is still heard. By itself a browser makes all of it louder then, here by 5 dB. */
const PRESSED = { threshold: -9, knee: 0, ratio: 12, attack: 0.002, release: 0.2 };
const FAR = { open: 9000, halves: 3.2, least: 420 }; // hertz: so clear is a sound right behind a doorway; metres after which only half of that is left

/** How loud: half of it so many metres away, and beyond. */
export const fading = (metres, half) => 1 / (1 + Math.max(0, metres - 1) / half);
/** Which hertz still get through; heard: see hearing.js. */
export const clearness = ({ metres, isApart }) => (isApart ? Math.max(FAR.least, FAR.open * 0.5 ** (metres / FAR.halves)) : 18000);
/** -1 left to 1 right; turn: radians from straight ahead. */
export const sideOf = (turn) => -0.75 * Math.sin(turn);

/** The way to the loudspeaker. loudness: 0 to 1. Returns { entry: what is to be heard goes in there, setLoudness(share) }. */
export function createOutlet(context, loudness) {
  const [entry, exit] = [new DynamicsCompressorNode(context, PRESSED), new GainNode(context, { gain: loudness })];
  entry.connect(exit).connect(context.destination);
  return { entry, setLoudness: (share) => { exit.gain.value = share; } };
}

/**
 * context: of the browser's sound, out: where all of it goes, buffers: Map of name to sound. Returns { context, out, bus (what goes through it echoes), buffers,
 * play(name, { loud, side, pitch, clear: hertz, wait, from, seconds }): returns its loudness, hiss(...), ring(...), knock(...), echo(share) }.
 */
export function createStudio(context, out, buffers) {
  const bus = new GainNode(context);
  const tail = new GainNode(context, { gain: 0 });
  bus.connect(out);
  bus.connect(tail).connect(new ConvolverNode(context, { buffer: emptyRoom(context) })).connect(out);

  /** share: of what is heard, how much comes back from the walls. */
  const echo = (share) => tail.gain.setTargetAtTime(share, context.currentTime, ECHO.changes);

  /** from, seconds: only a part of the recording. */
  function play(name, { loud, side = 0, pitch = 1, clear = 18000, wait = 0, from = 0, seconds }) {
    const source = new AudioBufferSourceNode(context, { buffer: buffers.get(name), playbackRate: pitch });
    const gain = new GainNode(context, { gain: loud });
    source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: clear, Q: 0.4 })).connect(gain).connect(new StereoPannerNode(context, { pan: side })).connect(bus);
    source.start(context.currentTime + wait, from, seconds);
    return gain.gain;
  }

  /** Noise of one pitch. shape(t): how loud at each time, t from 0 to 1. */
  function hiss({ seconds, pitch, sharp, loud, shape, wait = 0 }) {
    const noise = new AudioBuffer({ length: context.sampleRate * seconds, sampleRate: context.sampleRate });
    noise.getChannelData(0).forEach((_, i, all) => (all[i] = (Math.random() * 2 - 1) * shape(i / all.length)));
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    source.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch, Q: sharp })).connect(new GainNode(context, { gain: loud })).connect(bus);
    source.start(context.currentTime + wait);
  }

  /** Small and hard: a ring, a bolt. pitches: of what rings in it. */
  function ring(pitches, { wait = 0, loud, seconds = 0.28 }) {
    const at = context.currentTime + wait;
    for (const pitch of pitches) {
      const note = new OscillatorNode(context, { frequency: pitch * (0.98 + 0.04 * Math.random()) });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(loud, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      note.connect(gain).connect(bus);
      note.start(at);
      note.stop(at + seconds);
    }
  }

  const knock = (wait, pitch, loud) => hiss({ seconds: 0.08, pitch, sharp: 1.4, loud, wait, shape: (t) => (1 - t) ** 4 });

  return { context, out, bus, buffers, play, hiss, ring, knock, echo };
}

/** What comes back from the walls of an empty room: noise that dies away, another one for each ear. */
function emptyRoom(context) {
  const { sampleRate } = context;
  const room = new AudioBuffer({ length: sampleRate * ECHO.seconds, sampleRate, numberOfChannels: 2 });
  const follow = 1 - Math.exp((-2 * Math.PI * ECHO.dull) / sampleRate);
  for (const channel of [0, 1]) {
    let dull = 0; // the high notes stay in the curtains
    room.getChannelData(channel).forEach((_, i, all) => {
      dull += (Math.random() * 2 - 1 - dull) * follow;
      all[i] = dull * Math.exp((-ECHO.dies * i) / all.length);
    });
  }
  return room;
}
