// What the witch and the mistress say aloud. The recordings come from art/voices.py, all equally loud; here they get their place: before the
// thief in the main door, in the flame of the candle, out of the dark, or behind them.
import LENGTHS from './voice-lengths.json' with { type: 'json' };

export const VOICES = Object.keys(LENGTHS); // named after the places of their words in words.js
/** loud: beside the recording, side: -1 left to 1, from, to: hertz that get through, flickers: how much of it comes and goes with the flame, isEchoing: in the empty house. */
const PLACES = {
  door: { loud: 0.85, side: 0, from: 80, to: 9000, flickers: 0, isEchoing: true },
  flame: { loud: 0.8, side: 0.12, from: 420, to: 3600, flickers: 0.22, isEchoing: false }, // thin and near: the candle is in the right hand
  dark: { loud: 0.95, side: -0.35, from: 80, to: 5200, flickers: 0, isEchoing: true },
  behind: { loud: 0.95, side: 0.45, from: 140, to: 7000, flickers: 0, isEchoing: false }, // at the thief's ear
  outside: { loud: 0.75, side: 0, from: 160, to: 4600, flickers: 0, isEchoing: true },
};
const LOUDER = { forbids: 1.3, no: 1.35, 'list-1-0': 1.15 }; // she shouts
const FLICKER = 8.3; // times a second
const [BETWEEN, FADES] = [0.35, 0.06]; // seconds: between two recordings, and until one that is broken off is gone
const WIDE_OPEN = 0.17; // so loud is the voice when her mouth is open as wide as it gets

/** studio: see studio.js. Returns { say(names: of one recording or more, one after the other, place, wait: seconds), hush(), mouth(): how far the witch in the door opens it now, 0 to 1, isSpeaking() }. Only one voice speaks at a time. */
export function createVoices({ context, bus, out, buffers }) {
  const ear = new AnalyserNode(context, { fftSize: 1024 });
  const wave = new Float32Array(ear.fftSize);
  let speaking = null; // { sources, gain, until: seconds }

  function say(names, place, wait = 0) {
    hush();
    const { loud, side, from, to, flickers, isEchoing } = PLACES[place];
    const gain = new GainNode(context, { gain: loud * (LOUDER[names[0]] ?? 1) });
    const thin = new BiquadFilterNode(context, { type: 'highpass', frequency: from, Q: 0.6 });
    const flame = new GainNode(context, { gain: 1 - flickers / 2 });
    thin.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: to, Q: 0.6 })).connect(flame).connect(gain).connect(new StereoPannerNode(context, { pan: side })).connect(isEchoing ? bus : out);
    if (place === 'door') thin.connect(ear);
    let at = context.currentTime + wait;
    const sources = names.map((name) => {
      const source = new AudioBufferSourceNode(context, { buffer: buffers.get(name) });
      source.connect(thin);
      source.start(at);
      at += source.buffer.duration + BETWEEN;
      return source;
    });
    if (flickers) sources.push(flicker(flame.gain, flickers / 2, at));
    speaking = { sources, gain, until: at };
  }

  function flicker(value, share, until) {
    const wind = new OscillatorNode(context, { frequency: FLICKER });
    wind.connect(new GainNode(context, { gain: share })).connect(value);
    wind.start();
    wind.stop(until);
    return wind;
  }

  function hush() {
    if (!speaking) return;
    const { sources, gain } = speaking;
    gain.gain.setTargetAtTime(0, context.currentTime, FADES / 3);
    for (const source of sources) source.stop(context.currentTime + FADES);
    speaking = null;
  }

  function mouth() {
    ear.getFloatTimeDomainData(wave);
    return Math.min(1, Math.sqrt(wave.reduce((sum, one) => sum + one * one, 0) / wave.length) / WIDE_OPEN);
  }

  const isSpeaking = () => speaking !== null && context.currentTime < speaking.until;

  return { say, hush, mouth, isSpeaking };
}
