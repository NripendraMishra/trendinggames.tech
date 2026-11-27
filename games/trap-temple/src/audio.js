// Sound effects made in the browser with Web Audio — no audio files to download.
// The AudioContext can only start after a user gesture, so initAudio() is called on the first key/tap.

let ac = null;
let master = null;
let noiseBuf = null;
let muted = false;
const VOLUME = 1;

export function initAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    // a gentle limiter: holds down only the loudest moments (many sounds at once), so nothing clips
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

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : VOLUME, ac.currentTime, 0.02);
}

export const isMuted = () => muted;

function tone(freq, start, dur, { type = 'square', vol = 0.3, slideTo = null, attack = 0.005 } = {}) {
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

function noise(start, dur, { vol = 0.3, freq = 1200, q = 1, slideTo = null, type = 'bandpass' } = {}) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, start);
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  s.connect(f).connect(g).connect(master);
  s.start(start);
  s.stop(start + dur + 0.02);
}

/** Current audio time, or null before the first gesture / while muted (skip the work). */
const now = () => (ac && !muted ? ac.currentTime : null);
const vary = () => 0.94 + Math.random() * 0.12; // small pitch change so repeats don't sound robotic

export const sfx = {
  jump() {
    const t = now();
    if (t === null) return;
    const p = vary();
    tone(300 * p, t, 0.12, { vol: 0.25, slideTo: 620 * p });
  },
  land() {
    const t = now();
    if (t === null) return;
    noise(t, 0.07, { vol: 2, freq: 400, q: 0.8 });
  },
  die() {
    const t = now();
    if (t === null) return;
    noise(t, 0.2, { vol: 1, freq: 1500, q: 0.6, slideTo: 300 });
    tone(420, t, 0.35, { type: 'sawtooth', vol: 0.26, slideTo: 70 });
  },
  door() {
    const t = now();
    if (t === null) return;
    [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.07, 0.18, { type: 'triangle', vol: 0.34 }));
  },
  /** Falling floor starts to shake. */
  crumble() {
    const t = now();
    if (t === null) return;
    noise(t, 0.3, { vol: 3.4, freq: 180, q: 1.2, slideTo: 90 });
  },
  /** Hidden spikes / fake door spikes snap out. */
  spikes() {
    const t = now();
    if (t === null) return;
    noise(t, 0.09, { vol: 0.35, freq: 5000, q: 2, type: 'highpass' });
    tone(1800, t, 0.06, { type: 'square', vol: 0.06, slideTo: 2600 });
  },
  crusherLand() {
    const t = now();
    if (t === null) return;
    tone(110, t, 0.35, { type: 'sine', vol: 0.6, slideTo: 40 });
    noise(t, 0.25, { vol: 0.35, freq: 250, q: 0.7 });
  },
  /** Runaway door: a cheeky "boing". */
  doorRun() {
    const t = now();
    if (t === null) return;
    tone(220, t, 0.12, { type: 'triangle', vol: 0.46, slideTo: 660 });
    tone(330, t + 0.13, 0.16, { type: 'triangle', vol: 0.42, slideTo: 990 });
  },
  boulder() {
    const t = now();
    if (t === null) return;
    noise(t, 0.9, { vol: 0.35, freq: 90, q: 0.9, type: 'lowpass' });
    tone(55, t, 0.9, { type: 'sine', vol: 0.25 });
  },
  /** Invisible block found. */
  reveal() {
    const t = now();
    if (t === null) return;
    tone(988, t, 0.12, { type: 'triangle', vol: 0.35 });
    tone(1319, t + 0.08, 0.25, { type: 'triangle', vol: 0.35 });
  },
  click() {
    const t = now();
    if (t === null) return;
    tone(900, t, 0.05, { type: 'triangle', vol: 0.32 });
  },
  victory() {
    const t = now();
    if (t === null) return;
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.11, i === 5 ? 0.6 : 0.2, { type: 'triangle', vol: 0.36 }));
  },
};
