// Plays sounds: some once, some round and round. The files are made by art/sounds.py. What is heard when is in heard.js.
const SPARE = 0.2; // seconds repeated at either end of a sound that goes round (SPARE in art/sounds.py)
const LET_GO = 0.12; // seconds, roughly, until what is told to stop has gone
const files = new Map(); // a name: the promise of its bytes, for every player of them

function bytesOf(name) {
  if (!files.has(name)) {
    const bytes = fetch(`./sounds/${name}.mp3`).then((answer) => {
      if (!answer.ok) throw new Error(`${answer.status}`);
      return answer.arrayBuffer();
    });
    bytes.catch(() => files.delete(name)); // the next try asks for it again
    files.set(name, bytes);
  }
  return files.get(name);
}

/**
 * One player of sounds, with a clock of its own that can be stopped. Nothing is heard before wake(), which has to be
 * called from a click or a key press: browsers allow no sound before one.
 */
export function createSounds() {
  const context = new AudioContext();
  const output = context.createGain();
  const limiter = context.createDynamicsCompressor(); // several at once stay clean
  Object.entries({ threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.2 }).forEach(([name, value]) => { limiter[name].value = value; });
  output.connect(limiter).connect(context.destination);
  const buffers = new Map();
  const loops = new Map(); // a name: { gain, level }
  const once = new Set(); // { source, gain } of what is heard, or will be in a moment
  let isAwake = false;
  let isResting = false;

  function load(names) {
    for (const name of names) if (!buffers.has(name)) bring(name);
  }

  async function bring(name) {
    try {
      const bytes = await bytesOf(name);
      buffers.set(name, await context.decodeAudioData(bytes.slice(0))); // decoding uses the bytes up
    } catch (error) {
      console.warn(`Sound ${name} is missing: ${error.message}`); // the game is played without it
    }
  }

  function createSource(name, level, side = 0) {
    const source = new AudioBufferSourceNode(context, { buffer: buffers.get(name) });
    const gain = new GainNode(context, { gain: level });
    source.connect(gain).connect(new StereoPannerNode(context, { pan: side })).connect(output);
    return { source, gain: gain.gain };
  }

  /** after: seconds from now, loudness: times its usual one, side: -1 left to 1 right. */
  function play(name, { after = 0, loudness = 1, side = 0 } = {}) {
    if (!isAwake || isResting || !buffers.has(name)) return; // asleep they would pile up and all be heard at once
    const playing = createSource(name, loudness, side);
    playing.source.onended = () => once.delete(playing);
    playing.source.start(context.currentTime + after);
    once.add(playing);
  }

  /** Keeps a sound going round, as loud as level says, or lets it die away at 0. slowness: seconds, roughly, until it is there. */
  function keep(name, level, slowness = 0.1) {
    if (!loops.has(name)) {
      if (!level || !isAwake || !buffers.has(name)) return;
      const { source, gain } = createSource(name, 0);
      Object.assign(source, { loop: true, loopStart: SPARE, loopEnd: source.buffer.duration - SPARE });
      source.start(0, SPARE);
      loops.set(name, { gain, level: 0 });
    }
    const loop = loops.get(name);
    if (loop.level === level) return;
    loop.level = level;
    loop.gain.cancelScheduledValues(context.currentTime);
    loop.gain.setTargetAtTime(level, context.currentTime, slowness / 3);
  }

  /** Everything ends now, also what was still to come. */
  function hush() {
    for (const { source, gain } of once) {
      gain.setTargetAtTime(0, context.currentTime, LET_GO / 3);
      source.stop(context.currentTime + LET_GO * 2);
    }
    for (const name of loops.keys()) keep(name, 0);
  }

  function goOnOrStop() {
    if (!isAwake) return;
    if (isResting) context.suspend();
    else context.resume();
  }

  return {
    load, play, keep, hush,
    wake() {
      if (isAwake && (isResting || context.state === 'running')) return;
      isAwake = true;
      goOnOrStop();
    },
    /** Its clock stands still, and with it all that is heard or still to come. */
    rest(shall) {
      if (shall === isResting) return;
      isResting = shall;
      goOnOrStop();
    },
    set loudness(value) {
      if (context.state === 'running') output.gain.setTargetAtTime(value, context.currentTime, 0.03); // no click
      else output.gain.value = value;
    },
  };
}
