// Horror only: the sounds of the lose flow (scare.js), made with WebAudio. kit = { ac, out, noiseBuf }.
// swell: a low growl and a rush of air rising for half a second, cut dead before the hit.
// hit: a deep boom, a long serpent hiss and a distorted shriek, a jaw snap after it.
// sting: under the LOST card, a cracked low bell and a sour chord fading.

/** One oscillator with an envelope: rises to vol at `peak` seconds, falls to nothing at len. */
function voice(ac, out, { type, freqs, at, len, vol, peak = 0.01 }) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freqs[0][1], t);
  for (const [when, f] of freqs.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t + when);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + peak);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + len + 0.05);
  return o;
}

function hiss(kit, { at, len, vol, freq, freq2, peak = 0.01, type = 'bandpass', q = 0.8 }) {
  const { ac, out, noiseBuf } = kit;
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(freq2, t + len);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + peak);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + len + 0.05);
}

/** A soft clipper, so the shriek tears instead of ringing. */
function distortion(ac) {
  const shaper = ac.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 4);
  }
  shaper.curve = curve;
  return shaper;
}

export function swell(kit) {
  const { ac, out } = kit;
  const growl = ac.createBiquadFilter();
  growl.type = 'lowpass';
  growl.frequency.setValueAtTime(180, ac.currentTime);
  growl.frequency.exponentialRampToValueAtTime(900, ac.currentTime + 0.5);
  growl.connect(out);
  for (const detune of [0, 7]) voice(ac, growl, { type: 'sawtooth', freqs: [[0, 52 + detune], [0.5, 78 + detune]], at: 0, len: 0.5, vol: 0.12, peak: 0.45 });
  hiss(kit, { at: 0, len: 0.5, vol: 0.18, freq: 300, freq2: 2500, peak: 0.47, type: 'lowpass' });
}

export function hit(kit) {
  const { ac, out } = kit;
  voice(ac, out, { type: 'sine', freqs: [[0, 120], [0.6, 28]], at: 0, len: 0.7, vol: 0.55 });
  hiss(kit, { at: 0, len: 1.3, vol: 0.3, freq: 5200, freq2: 3200, q: 1.2 });
  // the shriek: three detuned saws swooping up and down, torn by the clipper, shaped like a voice ("eee")
  const shaper = distortion(ac);
  const mouth = ac.createBiquadFilter();
  mouth.type = 'bandpass';
  mouth.frequency.value = 2400;
  mouth.Q.value = 1.5;
  const level = ac.createGain();
  level.gain.value = 0.5;
  shaper.connect(mouth);
  mouth.connect(level);
  level.connect(out);
  for (const k of [1, 1.013, 0.987]) {
    const o = voice(ac, shaper, { type: 'sawtooth', freqs: [[0, 700 * k], [0.12, 1450 * k], [0.9, 620 * k]], at: 0.01, len: 0.95, vol: 0.2 });
    const shake = ac.createOscillator();
    shake.frequency.value = 23;
    const depth = ac.createGain();
    depth.gain.value = 45;
    shake.connect(depth);
    depth.connect(o.frequency);
    shake.start();
    shake.stop(ac.currentTime + 1.1);
  }
  // the jaws snapping
  hiss(kit, { at: 0.45, len: 0.06, vol: 0.4, freq: 1800, freq2: 900, q: 2 });
  voice(ac, out, { type: 'sine', freqs: [[0, 180], [0.08, 60]], at: 0.45, len: 0.1, vol: 0.3 });
}

export function sting(kit) {
  const { ac, out } = kit;
  for (const [ratio, vol, len] of [[1, 0.09, 3.5], [2.0, 0.04, 2.5], [2.76, 0.05, 2.2], [5.4, 0.02, 1.2]]) {
    voice(ac, out, { type: 'sine', freqs: [[0, 98 * ratio]], at: 0, len, vol });
  }
  for (const f of [220, 233, 311]) voice(ac, out, { type: 'triangle', freqs: [[0, f], [2.6, f * 0.97]], at: 0.05, len: 2.6, vol: 0.035, peak: 0.3 });
}
