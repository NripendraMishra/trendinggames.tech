// The music of the night: what grows while she hunts, and the pieces that belong to the scenes with the witch. It steps back when somebody speaks.
import LENGTHS from './music-lengths.json' with { type: 'json' };

const LOUD = { stalks: 0.15, chase: 0.34, rises: 0.62, bound: 0.32, free: 0.42 }; // beside the recording
const FASTER = 0.02; // with each of the four things that are gone, the hunt sounds faster and higher
const STEPS_BACK = { to: 0.5, within: 0.12 }; // share, seconds
const [SOFT, FADES] = [0.06, 0.4]; // seconds
const SPARE = 0.2; // seconds that are repeated at either end of an endless piece, see art/music.py: so it has no seam, though browsers add some silence to an mp3
const ENDLESS = ['stalks', 'chase'];
export const MUSIC = Object.keys(LENGTHS);

/** Starts a piece from its beginning. Returns { gain, stop(seconds): fades away }. */
export function playPiece(context, buffers, name, { isEndless, loud, comes = 0, pitch = 1 }, to) {
  const start = isEndless ? SPARE : 0;
  const source = new AudioBufferSourceNode(context, { buffer: buffers.get(name), playbackRate: pitch, loop: isEndless, loopStart: start, loopEnd: start + LENGTHS[name] });
  const gain = new GainNode(context, { gain: comes ? 0 : loud });
  if (comes) gain.gain.setTargetAtTime(loud, context.currentTime, comes / 3);
  source.connect(gain).connect(to);
  source.start(context.currentTime, start);
  const stop = (seconds) => {
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(0, context.currentTime, seconds / 5);
    source.stop(context.currentTime + seconds);
  };
  return { gain: gain.gain, stop };
}

/** studio: see studio.js. Returns { follow({ stalks, chase }: see tension.js, thefts, isTalking: somebody speaks), scene(name): 'rises', 'bound' or 'free', endScene(): and its music }. */
export function createScore({ context, out, buffers }) {
  const all = new GainNode(context);
  all.connect(out);
  const playing = new Map(); // name to what playPiece returned

  function follow(tension, thefts, isTalking) {
    all.gain.setTargetAtTime(isTalking ? STEPS_BACK.to : 1, context.currentTime, STEPS_BACK.within);
    for (const name of ENDLESS) {
      const piece = playing.get(name);
      if (tension[name] === 0) end(name);
      else if (piece) piece.gain.setTargetAtTime(LOUD[name] * tension[name], context.currentTime, SOFT);
      else begin(name, { isEndless: true, loud: LOUD[name] * tension[name], comes: SOFT, pitch: name === 'chase' ? 1 + FASTER * thefts : 1 });
    }
  }

  const begin = (name, how) => playing.set(name, playPiece(context, buffers, name, how, all));

  function end(name) {
    playing.get(name)?.stop(FADES);
    playing.delete(name);
  }

  const scene = (name) => begin(name, { isEndless: false, loud: LOUD[name] });
  const endScene = () => [...playing.keys()].filter((name) => !ENDLESS.includes(name)).forEach(end);

  return { follow, scene, endScene };
}
