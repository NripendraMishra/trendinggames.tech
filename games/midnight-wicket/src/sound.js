// The game's sounds, made in the browser with Web Audio: no files to download. Game sounds only (bat, ball,
// stumps, calls, menu) here; the cremation-ground ambience and the ghosts' voices are in ambience.js, which plays
// through the same tone / noise helpers. The AudioContext can only start after a user gesture, so initAudio()
// is called on the first tap or key.

let ac = null;
let master = null;
let noiseBuf = null;
let muted = false;

export function initAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 1;
    // a gentle limiter: holds down only the loudest moments, so nothing clips
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.knee.value = 6;
    limit.ratio.value = 12;
    limit.attack.value = 0.001;
    limit.release.value = 0.15;
    master.connect(limit).connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
}

export function setMuted(isMuted) {
  muted = isMuted;
  if (master) master.gain.setTargetAtTime(isMuted ? 0 : 1, ac.currentTime, 0.02);
}

export function tone(freq, start, dur, { type = 'sine', vol = 0.3, slideTo = null, attack = 0.004 } = {}) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  o.connect(g).connect(master);
  o.start(start);
  o.stop(start + dur + 0.02);
}

/** One second of white noise, made once. */
export function noiseBuffer() {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** pan = -1 (left) .. 1 (right). */
export function noise(start, dur, { vol = 0.3, freq = 1200, q = 1, slideTo = null, type = 'bandpass', attack = 0.002, pan = 0 } = {}) {
  const s = ac.createBufferSource();
  s.buffer = noiseBuffer();
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, start);
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + attack);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  const panner = ac.createStereoPanner();
  panner.pan.value = pan;
  s.connect(f).connect(g).connect(panner).connect(master);
  s.start(start);
  s.stop(start + dur + 0.02);
}

/** Current audio time, or null before the first gesture / while muted (skip the work). */
export const now = () => (ac && !muted ? ac.currentTime : null);

/** The context and the master volume, for sounds that loop (ambience.js), or null before the first gesture. */
export const audioOut = () => (ac ? { ac, master } : null);
const vary = () => 0.94 + Math.random() * 0.12; // small pitch change so repeats don't sound robotic

// how hard the bat meets the ball, by shot
const CRACK = { six: 1, four: 0.85, two: 0.55, one: 0.45 };

export const sfx = {
  /** The ghost glides in for his run-up. */
  runup() {
    const t = now();
    if (t === null) return;
    noise(t, 1.3, { vol: 0.12, freq: 500, q: 0.7, slideTo: 1400, attack: 0.6 });
  },
  /** The bat cuts the air. */
  swing() {
    const t = now();
    if (t === null) return;
    noise(t, 0.2, { vol: 0.3, freq: 700 * vary(), q: 1.4, slideTo: 2600, attack: 0.05 });
  },
  /** The ball pitches. */
  bounce() {
    const t = now();
    if (t === null) return;
    noise(t, 0.08, { vol: 0.9, freq: 320, q: 0.8, type: 'lowpass' });
    tone(130 * vary(), t, 0.09, { vol: 0.3, slideTo: 70 });
  },
  /** What the ball did: a hit off the bat, an edge, the stumps, the keeper's gloves. */
  result(kind) {
    const t = now();
    if (t === null) return;
    const p = vary();
    if (CRACK[kind]) {
      // willow on leather: a sharp crack with a wooden body under it
      const k = CRACK[kind];
      noise(t, 0.05, { vol: 1.6 * k, freq: 3200, q: 0.9, type: 'highpass' });
      tone(1150 * p, t, 0.07, { type: 'triangle', vol: 0.45 * k });
      tone(190 * p, t, 0.14, { vol: 0.5 * k, slideTo: 90 });
      if (kind === 'six') [523, 784, 1047].forEach((f, i) => tone(f, t + 0.12 + i * 0.09, 0.3, { type: 'triangle', vol: 0.22 }));
      if (kind === 'four') [523, 784].forEach((f, i) => tone(f, t + 0.12 + i * 0.09, 0.26, { type: 'triangle', vol: 0.2 }));
    } else if (kind === 'edge' || kind === 'caught') {
      tone(2400 * p, t, 0.03, { type: 'triangle', vol: 0.3 });
      noise(t, 0.03, { vol: 0.5, freq: 5000, q: 1, type: 'highpass' });
      if (kind === 'caught') out(t + 0.5);
    } else if (kind === 'bowled') {
      // stumps knocked over: wooden knocks one after another
      [0, 0.04, 0.1, 0.17].forEach((d, i) => tone((900 - i * 120) * p, t + d, 0.07, { type: 'triangle', vol: 0.4 - i * 0.07 }));
      noise(t, 0.15, { vol: 0.8, freq: 1800, q: 0.8 });
      out(t + 0.25);
    } else {
      // dot: the keeper takes it
      noise(t + 0.18, 0.07, { vol: 0.7, freq: 600, q: 0.8, type: 'lowpass' });
    }
  },
  click() {
    const t = now();
    if (t === null) return;
    tone(700, t, 0.05, { type: 'triangle', vol: 0.3 });
  },
  survived() {
    const t = now();
    if (t === null) return;
    [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.13, i === 3 ? 0.7 : 0.22, { type: 'triangle', vol: 0.3 }));
  },
  lost() {
    const t = now();
    if (t === null) return;
    [220, 196, 165].forEach((f, i) => tone(f, t + i * 0.3, 0.5, { type: 'sawtooth', vol: 0.12 }));
    tone(55, t, 1.6, { vol: 0.35 });
  },
};

/** A wicket falls: a low, heavy sting. */
function out(t) {
  tone(196, t, 0.9, { type: 'sawtooth', vol: 0.14, slideTo: 98 });
  tone(65, t, 1.1, { vol: 0.4, slideTo: 40 });
}
