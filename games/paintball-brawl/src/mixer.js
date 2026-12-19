// Where the sounds come together: a channel for each kind, a limiter over all, and how loud and from which side a
// spot in the yard is heard.
const CHANNELS = { fight: 0.9, music: 0.15, cues: 0.5 }; // music stays under the fight
const HEARD = { half: 9, upTo: 60 }; // metres: where a sound is half as loud, and where it is gone
const WIDEST = 0.8; // of full left or right
const PAUSED_MUSIC = 0.35;

export function createMixer(context) {
  const master = context.createGain();
  const limiter = context.createDynamicsCompressor();
  Object.entries({ threshold: -14, knee: 8, ratio: 16, attack: 0.001, release: 0.18 }).forEach(([name, value]) => { limiter[name].value = value; });
  const output = context.createGain();
  output.gain.value = 0.8; // room for the first instant of a sound, which the limiter is too late for
  master.connect(limiter).connect(output).connect(context.destination);
  const channels = {};
  for (const [name, volume] of Object.entries(CHANNELS)) {
    channels[name] = context.createGain();
    channels[name].gain.value = volume;
    channels[name].connect(master);
  }
  const ear = { x: 0, y: 0, z: 0, rightX: 1, rightZ: 0 };

  /** How a spot sounds from the camera: { volume: 0..1, side: -1..1 }. */
  function hear({ x, y, z }) {
    const away = { x: x - ear.x, y: y - ear.y, z: z - ear.z };
    const distance = Math.hypot(away.x, away.y, away.z);
    const fade = Math.max(0, 1 - distance / HEARD.upTo);
    const side = distance > 0.1 ? (away.x * ear.rightX + away.z * ear.rightZ) / distance : 0;
    return { volume: (HEARD.half / (HEARD.half + distance)) * fade, side: side * WIDEST };
  }

  const glide = (param, value) => param.setTargetAtTime(value, context.currentTime, 0.03);

  return {
    context, channels,
    setState({ isMuted, isPaused }) {
      glide(master.gain, isMuted ? 0 : 1);
      glide(channels.music.gain, CHANNELS.music * (isPaused ? PAUSED_MUSIC : 1));
    },
    /** camera: anything with a Three.js matrixWorld. */
    listenFrom({ matrixWorld: { elements } }) {
      const flat = Math.hypot(elements[0], elements[2]) || 1;
      Object.assign(ear, { x: elements[12], y: elements[13], z: elements[14], rightX: elements[0] / flat, rightZ: elements[2] / flat });
    },
    /** A one-off sound's way in from a spot, or null when it is too far to hear. */
    inputAt(spot) {
      const { volume, side } = hear(spot);
      if (volume < 0.03) return null;
      const gain = context.createGain();
      const pan = context.createStereoPanner();
      gain.gain.value = volume;
      pan.pan.value = side;
      gain.connect(pan).connect(channels.fight);
      return gain;
    },
  };
}
