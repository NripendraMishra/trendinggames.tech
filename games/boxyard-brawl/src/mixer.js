// Where the sounds come together: a channel for each kind, a limiter over all, and how loud and from which side a
// spot in the yard is heard.
const CHANNELS = { fight: 1.9, cars: 0.12, music: 0.19, cues: 0.62 }; // set by measuring: blasts on top, engines and music under them
const HEARD = { half: 13, upTo: 75 }; // metres: where a sound is half as loud, and where it is gone
const WIDEST = 0.8; // of full left or right

export function createMixer(context) {
  const master = context.createGain();
  const limiter = context.createDynamicsCompressor();
  Object.entries({ threshold: -14, knee: 8, ratio: 16, attack: 0.001, release: 0.18 }).forEach(([name, value]) => { limiter[name].value = value; });
  const output = context.createGain();
  output.gain.value = 0.8; // room for the first instant of a blast, which the limiter is too late for
  master.connect(limiter).connect(output).connect(context.destination);
  const channels = {};
  for (const [name, volume] of Object.entries(CHANNELS)) {
    channels[name] = context.createGain();
    channels[name].gain.value = volume;
    channels[name].connect(master);
  }
  const ear = { x: 0, y: 0, z: 0, rightX: 1, rightZ: 0 };

  /** How a spot sounds from the camera: { volume: 0..1, side: -1..1 }. */
  function hear({ x, y = 0, z }) {
    const away = { x: x - ear.x, y: y - ear.y, z: z - ear.z };
    const distance = Math.hypot(away.x, away.y, away.z);
    const fade = Math.max(0, 1 - distance / HEARD.upTo);
    const side = distance > 0.1 ? (away.x * ear.rightX + away.z * ear.rightZ) / distance : 0;
    return { volume: (HEARD.half / (HEARD.half + distance)) * fade * 1.6, side: side * WIDEST };
  }

  return {
    context, channels, hear,
    /** music, effects: 0..1 as the player set them. isFightHeard: false behind the menus. */
    setLevels({ music, effects, isMuted, isFightHeard }) {
      const glide = (param, value) => param.setTargetAtTime(value, context.currentTime, 0.03);
      const shares = { music, cues: effects, fight: isFightHeard ? effects : 0, cars: isFightHeard ? effects : 0 };
      for (const [name, share] of Object.entries(shares)) glide(channels[name].gain, CHANNELS[name] * share ** 2); // squared: even steps to the ear
      glide(master.gain, isMuted ? 0 : 1);
    },
    /** camera: anything with a Three.js matrixWorld. */
    listenFrom({ matrixWorld: { elements } }) {
      const flat = Math.hypot(elements[0], elements[2]) || 1;
      Object.assign(ear, { x: elements[12], y: elements[13], z: elements[14], rightX: elements[0] / flat, rightZ: elements[2] / flat });
    },
    /** A one-off sound's way in from a spot, or null when it is too far to hear. */
    inputAt(spot) {
      const { volume, side } = hear(spot);
      if (volume < 0.02) return null;
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      gain.gain.value = volume;
      pan.pan.value = side;
      gain.connect(pan).connect(channels.fight);
      return gain;
    },
  };
}
