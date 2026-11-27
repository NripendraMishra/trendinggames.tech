// All sounds are made with WebAudio at run time (no audio files): tractor engine, pumpkin crack,
// thud, win / fail jingles and a button click. Browsers only allow audio after a user gesture,
// so the audio context is created on the first key press or tap.

let ac = null;
let master = null;
let engine = null;
let muted = false;
let noiseBuf = null;

function init() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  engine = makeEngine();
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
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.02);
}

// ---------- engine: two detuned low oscillators, low-passed, with a "putt-putt" amplitude wobble ----------
function makeEngine() {
  const out = ac.createGain();
  out.gain.value = 0;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500;
  filter.Q.value = 2;
  const chug = ac.createGain(); // modulated by the LFO
  chug.gain.value = 0.6;
  const a = ac.createOscillator();
  a.type = 'sawtooth';
  const b = ac.createOscillator();
  b.type = 'square';
  a.connect(chug);
  b.connect(chug);
  chug.connect(filter);
  filter.connect(out);
  out.connect(master);
  const lfo = ac.createOscillator();
  lfo.type = 'square';
  const depth = ac.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth);
  depth.connect(chug.gain);
  a.start();
  b.start();
  lfo.start();
  return { out, filter, a, b, lfo };
}

/** rpm 0..1 (wheel speed), load 0..1 (gas held), on: engine audible at all. */
export function setEngine(rpm, load, on) {
  if (!engine) return;
  const t = ac.currentTime;
  const f = 34 + rpm * 46 + load * 10;
  engine.a.frequency.setTargetAtTime(f, t, 0.08);
  engine.b.frequency.setTargetAtTime(f * 0.501, t, 0.08);
  engine.lfo.frequency.setTargetAtTime(7 + rpm * 16 + load * 4, t, 0.08);
  engine.filter.frequency.setTargetAtTime(380 + load * 700 + rpm * 300, t, 0.1);
  engine.out.gain.setTargetAtTime(on ? 0.05 + load * 0.05 : 0, t, on ? 0.1 : 0.05);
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
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let lastCrack = 0;
export const sfx = {
  crack() {
    if (!ac || ac.currentTime - lastCrack < 0.05) return; // several at once sound like one
    lastCrack = ac.currentTime;
    noise(0.09, 'highpass', 1800, 0.7, 0.5); // the snap
    noise(0.28, 'lowpass', 700, 1, 0.45, 0.01); // the squish
    tone('sine', 150, 45, 0.22, 0.5); // the thump
  },
  thud() {
    if (!ac) return;
    tone('sine', 120, 55, 0.16, 0.35);
    noise(0.08, 'lowpass', 400, 1, 0.2);
  },
  win() {
    if (!ac) return;
    [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.35, 0.22, i * 0.11));
    tone('triangle', 1319, 1319, 0.5, 0.14, 0.44);
  },
  fail() {
    if (!ac) return;
    [392, 330, 262].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.3, 0.09, i * 0.17));
  },
  click() {
    if (!ac) return;
    tone('sine', 880, 660, 0.06, 0.15);
  },
};
