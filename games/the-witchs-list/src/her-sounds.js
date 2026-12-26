// What is heard of the mistress: her dress, her breath, the thief's own heart, a shriek when she has seen them, her scream, and her cry after a theft.
const LOUD = { dress: 0.75, breath: 0.6, heart: 0.75, drone: 0.05, shriek: 0.2, scream: 1 };
const FAR = { dress: 9, breath: 3.2, heart: 7 }; // metres: from here on nothing is heard
const WALL = { share: 0.55, pitch: 650, open: 9000 }; // behind a wall: quieter, and only the low notes
const BEAT = { slow: 1.15, fast: 0.42 }; // seconds
const SOFT = 0.12; // seconds
const CRY = { after: 0.8, pitch: [0.55, 0.62, 0.7, 0.82], loud: [0.3, 0.42, 0.56, 0.75], echoes: 3, every: 0.34, fades: 0.45 }; // after: seconds; pitch, loud: after the first theft, the second...; echoes: of the empty rooms, every: seconds

/** context: of the browser's sound, buffers: Map of name to sound, with dress, breath, heart and scream. Returns { step(dt, state), happen(what), cry(thefts) }. */
export function createHerSounds(context, buffers) {
  const side = new StereoPannerNode(context);
  const wall = new BiquadFilterNode(context, { type: 'lowpass', frequency: WALL.open });
  wall.connect(side).connect(context.destination);
  const endless = (name) => {
    const gain = new GainNode(context, { gain: 0 });
    const source = new AudioBufferSourceNode(context, { buffer: buffers.get(name), loop: true });
    source.connect(gain).connect(wall);
    source.start();
    return gain.gain;
  };
  const [dress, breath] = [endless('dress'), endless('breath')];
  const drone = createDrone(context);
  let untilBeat = 0;

  const near = (distance, far) => Math.max(0, 1 - distance / far) ** 1.6;
  const set = (value, wanted) => value.setTargetAtTime(wanted, context.currentTime, SOFT);

  /** state: { distance, turn (where she is, radians from straight ahead), speed, isApart, isHunting }. */
  function step(dt, { distance, turn, speed, isApart, isHunting }) {
    const through = isApart ? WALL.share : 1;
    set(dress, LOUD.dress * near(distance, FAR.dress) * through * Math.min(1, speed));
    set(breath, LOUD.breath * near(distance, FAR.breath) * through);
    set(wall.frequency, isApart ? WALL.pitch : WALL.open);
    set(side.pan, -0.8 * Math.sin(turn));
    set(drone, isHunting ? LOUD.drone : 0);
    const fear = Math.max(near(distance, FAR.heart), isHunting ? 0.7 : 0);
    untilBeat -= dt;
    if (untilBeat > 0 || fear < 0.05) return;
    untilBeat = BEAT.slow + (BEAT.fast - BEAT.slow) * fear;
    once('heart', LOUD.heart * fear);
  }

  function once(name, loud, pitch = 1) {
    const source = new AudioBufferSourceNode(context, { buffer: buffers.get(name), playbackRate: pitch });
    source.connect(new GainNode(context, { gain: loud })).connect(context.destination);
    source.start();
  }

  /** From wherever she is, through the whole house: slow and deep at first, angrier with every theft. */
  function cry(thefts) {
    const [pitch, loud] = [CRY.pitch[thefts - 1], CRY.loud[thefts - 1]];
    for (let i = 0; i <= CRY.echoes; i++) {
      const source = new AudioBufferSourceNode(context, { buffer: buffers.get('scream'), playbackRate: pitch });
      source.connect(new GainNode(context, { gain: loud * CRY.fades ** i })).connect(wall);
      source.start(context.currentTime + CRY.after + i * CRY.every);
    }
  }

  /** Strings torn upwards: she has seen the thief. */
  function shriek() {
    const now = context.currentTime;
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.linearRampToValueAtTime(LOUD.shriek, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    gain.connect(context.destination);
    for (const pitch of [620, 657, 701, 988]) {
      const string = new OscillatorNode(context, { type: 'sawtooth', frequency: pitch * 0.8 });
      string.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.35);
      string.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: 1900, Q: 0.8 })).connect(new GainNode(context, { gain: 0.5 })).connect(gain);
      string.start(now);
      string.stop(now + 1.6);
    }
  }

  /** what: 'saw' or 'caught', as night.js tells it, or 'gone': nothing is heard of her any more. */
  function happen(what) {
    if (what === 'saw') shriek();
    if (what !== 'caught' && what !== 'gone') return;
    for (const value of [dress, breath, drone]) set(value, 0);
    if (what === 'caught') once('scream', LOUD.scream);
  }

  return { step, happen, cry };
}

/** Two deep notes that rub against each other, as long as she hunts. Returns its loudness. */
function createDrone(context) {
  const gain = new GainNode(context, { gain: 0 });
  const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: 260 });
  dull.connect(gain).connect(context.destination);
  for (const pitch of [55, 58.3, 82.6]) {
    const note = new OscillatorNode(context, { type: 'sawtooth', frequency: pitch });
    note.connect(dull);
    note.start();
  }
  return gain.gain;
}
