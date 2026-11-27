// Sound effects made in the browser with Web Audio — no audio files to download.
// The AudioContext can only start after a user gesture, so initAudio() is called on the first tap.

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

function noise(start, dur, { vol = 0.3, freq = 1200, q = 1, slideTo = null } = {}) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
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

const now = () => (ac ? ac.currentTime : null);

export const sfx = {
  /** Bulb-horn "pom-pom" + engine whoosh as an auto drives out. Slight pitch change each time. */
  horn() {
    const t = now();
    if (t === null) return;
    const p = 0.9 + Math.random() * 0.2;
    tone(560 * p, t, 0.09, { vol: 0.32, slideTo: 500 * p });
    tone(560 * p, t + 0.12, 0.11, { vol: 0.32, slideTo: 470 * p });
    noise(t + 0.02, 0.45, { vol: 0.28, freq: 300, slideTo: 1400, q: 0.8 });
  },
  crash() {
    const t = now();
    if (t === null) return;
    noise(t, 0.18, { vol: 0.5, freq: 900, q: 0.7 });
    tone(150, t, 0.22, { type: 'sine', vol: 0.5, slideTo: 55 });
    tone(320, t + 0.02, 0.08, { type: 'square', vol: 0.08, slideTo: 200 });
  },
  heartLost() {
    const t = now();
    if (t === null) return;
    tone(440, t + 0.06, 0.12, { type: 'triangle', vol: 0.4 });
    tone(330, t + 0.18, 0.2, { type: 'triangle', vol: 0.4 });
  },
  win() {
    const t = now();
    if (t === null) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.22, { type: 'triangle', vol: 0.42 }));
  },
  lose() {
    const t = now();
    if (t === null) return;
    [392, 330, 262].forEach((f, i) => tone(f, t + i * 0.16, 0.3, { type: 'triangle', vol: 0.44 }));
  },
  star(i) {
    const t = now();
    if (t === null) return;
    tone([880, 1109, 1319][i] ?? 880, t, 0.18, { type: 'triangle', vol: 0.38 });
  },
  click() {
    const t = now();
    if (t === null) return;
    tone(900, t, 0.05, { type: 'triangle', vol: 0.32 });
  },
};
