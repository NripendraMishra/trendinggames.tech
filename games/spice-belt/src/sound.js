// All sounds are made with WebAudio at run time (no audio files): a soft belt hum, switch clicks,
// a "plop" when a jar lands in the right box (rising in pitch over a streak), a gentle glass
// break, win / fail jingles and a button click. Browsers only allow audio after a user gesture,
// so the audio context is created on the first key press or tap.
// Everything goes through a low-pass filter and a compressor so nothing sounds harsh.

let ac = null;
let master = null;
let hum = null;
let muted = false;
let noiseBuf = null;
const VOLUME = 1;

function init() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  const tame = ac.createBiquadFilter();
  tame.type = 'lowpass';
  tame.frequency.value = 4200;
  const comp = ac.createDynamicsCompressor(); // a gentle limiter: only the loudest moments are held down
  comp.threshold.value = -8;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.001;
  comp.release.value = 0.15;
  master.connect(tame);
  tame.connect(comp);
  comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  hum = makeHum();
}
addEventListener('keydown', init);
addEventListener('pointerdown', init);
addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend();
  else ac.resume();
});

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : VOLUME, ac.currentTime, 0.02);
}

// ---------- belt hum: low filtered noise with a soft rattle from the slats ----------
function makeHum() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 160;
  f.Q.value = 0.8;
  const out = ac.createGain();
  out.gain.value = 0;
  const rattle = ac.createGain(); // the slats: amplitude wobble at the slat rate
  rattle.gain.value = 0.7;
  const lfo = ac.createOscillator();
  lfo.type = 'sine';
  const depth = ac.createGain();
  depth.gain.value = 0.3;
  lfo.connect(depth);
  depth.connect(rattle.gain);
  src.connect(f);
  f.connect(rattle);
  rattle.connect(out);
  out.connect(master);
  src.start();
  lfo.start();
  return { out, f, lfo };
}

/** speed in tiles / s; on = a level is running. */
export function setHum(speed, on) {
  if (!hum) return;
  const t = ac.currentTime;
  hum.f.frequency.setTargetAtTime(130 + speed * 40, t, 0.2);
  hum.lfo.frequency.setTargetAtTime(speed * 4, t, 0.2); // 4 slats per tile
  hum.out.gain.setTargetAtTime(on ? 0.5 + speed * 0.05 : 0, t, on ? 0.3 : 0.1);
}

// ---------- one-shots ----------
function noise(dur, type, freq, q, gain, when = 0) {
  const t = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

function tone(type, f0, f1, dur, gain, when = 0) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// pentatonic steps for the streak "plop" (never sounds off-key, whatever the streak)
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let lastBreak = 0;

export const sfx = {
  /** Player turns a switch: a short brass clack. */
  flip() {
    if (!ac) return;
    tone('triangle', 520, 360, 0.07, 0.52);
    noise(0.03, 'bandpass', 1800, 2, 0.19);
  },
  /** A shaky switch turns itself: two quick ticks, lower. */
  auto() {
    if (!ac) return;
    tone('triangle', 380, 300, 0.06, 0.38);
    tone('triangle', 330, 260, 0.06, 0.32, 0.07);
  },
  /** A jar drops from the chute onto the belt. */
  drop() {
    if (!ac) return;
    tone('sine', 180, 120, 0.08, 0.19);
  },
  /** Right box: a soft wooden plop; `streak` (1, 2, …) raises the pitch along a pentatonic scale. */
  good(streak = 1) {
    if (!ac) return;
    const step = PENTA[Math.min(PENTA.length - 1, streak - 1)];
    const f = 330 * Math.pow(2, step / 12);
    tone('sine', f * 1.4, f, 0.12, 0.4);
    tone('sine', f * 2, f * 2, 0.18, 0.09, 0.02); // a little shine on top
    noise(0.05, 'lowpass', 600, 0.7, 0.14);
  },
  /** Wrong box: a gentle glass break — a thud and a few soft tinkles. */
  bad() {
    if (!ac || ac.currentTime - lastBreak < 0.05) return;
    lastBreak = ac.currentTime;
    tone('sine', 150, 70, 0.18, 0.42);
    noise(0.18, 'bandpass', 2200, 1.5, 0.11, 0.005);
    for (let i = 0; i < 4; i++) tone('sine', 1500 + Math.random() * 1200, 1400, 0.12, 0.056, 0.02 + i * 0.035);
  },
  win() {
    if (!ac) return;
    [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f, 0.4, 0.31, i * 0.11));
    tone('sine', 1319, 1319, 0.6, 0.18, 0.44);
  },
  fail() {
    if (!ac) return;
    [392, 330, 262].forEach((f, i) => tone('triangle', f, f * 0.97, 0.35, 0.41, i * 0.17));
  },
  click() {
    if (!ac) return;
    tone('sine', 700, 560, 0.06, 0.27);
  },
};
