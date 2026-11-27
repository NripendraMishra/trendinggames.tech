// Horror-only sounds, made with WebAudio like the normal ones: night ambience (wind, a low beating drone,
// now and then a crow or a creak), a heavier rattling engine, a wet crack, a music-box win tune and a
// dissonant fail tune. sound.js hands over its audio context and helpers through start(); every call
// site there is a one-line `if (HORROR) ...`, so the normal game never runs any of this.

let K = null; // { ac, master, noise, tone } from sound.js
let eng = null;
let nextEvent = 0;
let timer = 0;

export function start(kit) {
  K = kit;
  ambience();
  eng = makeEngine();
  nextEvent = K.ac.currentTime + 5 + Math.random() * 5;
  // crows and creaks at random moments (only while the audio is running, so never in a hidden tab)
  if (!timer) {
    timer = setInterval(() => {
      if (!K || K.ac.state !== 'running') return;
      if (K.ac.currentTime < nextEvent) return;
      if (Math.random() < 0.55) crow();
      else creak();
      nextEvent = K.ac.currentTime + 7 + Math.random() * 11;
    }, 250);
  }
}

function longNoise(seconds) {
  const { ac } = K;
  const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function lfo(freq, amount, target, type = 'sine') {
  const { ac } = K;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = amount;
  o.connect(g);
  g.connect(target);
  o.start();
  return { o, g };
}

// ---------- ambience: wind in gusts + a low drone whose two tones beat slowly against each other ----------
function ambience() {
  const { ac, master } = K;
  const src = ac.createBufferSource();
  src.buffer = longNoise(4); // longer than the shared 1 s buffer, so the loop is not heard
  src.loop = true;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 520;
  bp.Q.value = 0.9;
  lfo(0.07, 260, bp.frequency); // the wind's pitch rises and falls
  const wind = ac.createGain();
  wind.gain.value = 0.018;
  lfo(0.11, 0.012, wind.gain); // gusts
  src.connect(bp);
  bp.connect(wind);
  wind.connect(master);
  src.start();

  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 260;
  const drone = ac.createGain();
  drone.gain.value = 0.012;
  lfo(0.05, 0.005, drone.gain); // swells
  for (const [f, type] of [
    [55, 'sine'],
    [57.4, 'sine'],
    [116.5, 'triangle'],
  ]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(lp);
    o.start();
  }
  lp.connect(drone);
  drone.connect(master);
}

// ---------- random night noises ----------
/** A crow far off: two or three rough, falling caws. */
export function crow() {
  const { ac, master } = K;
  const n = Math.random() < 0.5 ? 2 : 3;
  const level = 0.3 * (0.7 + Math.random() * 0.3);
  for (let i = 0; i < n; i++) {
    const t = ac.currentTime + i * 0.36;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(660, t);
    o.frequency.exponentialRampToValueAtTime(470, t + 0.24);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 1.6;
    const rasp = ac.createGain(); // fast flutter makes the voice hoarse
    rasp.gain.value = 0.5;
    const flutter = ac.createOscillator();
    flutter.type = 'square';
    flutter.frequency.value = 31;
    const fl = ac.createGain();
    fl.gain.value = 0.5;
    flutter.connect(fl);
    fl.connect(rasp.gain);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
    o.connect(bp);
    bp.connect(rasp);
    rasp.connect(g);
    g.connect(master);
    o.start(t);
    flutter.start(t);
    o.stop(t + 0.3);
    flutter.stop(t + 0.3);
  }
}

/** A slow wooden creak, like a door or a barn beam. */
export function creak() {
  const { ac, master } = K;
  const t = ac.currentTime;
  const dur = 0.9 + Math.random() * 0.5;
  const o = ac.createOscillator(); // the stick-slip clicks
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(34, t);
  o.frequency.linearRampToValueAtTime(58, t + dur * 0.6);
  o.frequency.linearRampToValueAtTime(40, t + dur);
  const bp = ac.createBiquadFilter(); // the wood's body
  bp.type = 'bandpass';
  bp.Q.value = 9;
  bp.frequency.setValueAtTime(780, t);
  bp.frequency.linearRampToValueAtTime(560, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.55, t + 0.15);
  g.gain.setValueAtTime(0.55, t + dur - 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(bp);
  bp.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// ---------- engine: lower and rougher than the normal one, with a loose metal rattle ----------
function makeEngine() {
  const { ac, master } = K;
  const out = ac.createGain();
  out.gain.value = 0;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 240;
  filter.Q.value = 1.4;
  const chug = ac.createGain();
  chug.gain.value = 0.55;
  const a = ac.createOscillator();
  a.type = 'sawtooth';
  const b = ac.createOscillator();
  b.type = 'sine';
  a.connect(chug);
  b.connect(chug);
  chug.connect(filter);
  filter.connect(out);
  out.connect(master);
  const putt = lfo(6, 0.4, chug.gain);
  // rattle: hiss through a narrow band, chopped on and off by a square wave
  const src = ac.createBufferSource();
  src.buffer = longNoise(2);
  src.loop = true;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1700;
  bp.Q.value = 4;
  const rattle = ac.createGain();
  rattle.gain.value = 0;
  const chop = lfo(12, 0, rattle.gain, 'square');
  src.connect(bp);
  bp.connect(rattle);
  rattle.connect(out);
  a.start();
  b.start();
  src.start();
  return { out, filter, a, b, putt, rattle, chop };
}

export function setEngine(rpm, load, on) {
  if (!eng) return;
  const t = K.ac.currentTime;
  const f = 34 + rpm * 34 + load * 6;
  eng.a.frequency.setTargetAtTime(f, t, 0.12);
  eng.b.frequency.setTargetAtTime(f * 0.5, t, 0.12);
  eng.putt.o.frequency.setTargetAtTime(5 + rpm * 9 + load * 3, t, 0.12);
  eng.chop.o.frequency.setTargetAtTime(9 + rpm * 16, t, 0.12);
  const r = 0.1 + rpm * 0.25 + load * 0.1; // rattle grows with speed
  eng.rattle.gain.setTargetAtTime(r, t, 0.15);
  eng.chop.g.gain.setTargetAtTime(r, t, 0.15);
  eng.filter.frequency.setTargetAtTime(190 + load * 220 + rpm * 150, t, 0.15);
  eng.out.gain.setTargetAtTime(on ? 0.055 + load * 0.022 : 0, t, on ? 0.15 : 0.05);
}

// ---------- one-shots ----------
/** Noise through a resonant low-pass that sweeps down: the wet "squelch". */
function squelch(dur, f0, f1, q, gain, when = 0) {
  const { ac, master } = K;
  const t = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = longNoise(1);
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

export function crack() {
  const { noise, tone } = K;
  noise(0.06, 'bandpass', 900, 1.4, 0.16); // the snap
  squelch(0.32, 1500, 220, 7, 0.28, 0.01); // the wet burst
  tone('sine', 120, 40, 0.26, 0.28); // the thump
  tone('sine', 1100, 480, 0.08, 0.07, 0.13); // drips
  tone('sine', 860, 400, 0.07, 0.05, 0.24);
}

/** A music-box tune in a minor key: bright tines with a slightly-off overtone, a little out of tune. */
export function win() {
  const { tone } = K;
  const notes = [659, 880, 1047, 988, 880, 659, 698, 659];
  notes.forEach((f, i) => {
    const when = i * 0.19;
    const dur = i === notes.length - 1 ? 1.3 : 0.7;
    const wob = 1 + (Math.random() - 0.5) * 0.008;
    tone('sine', f * wob, f * wob, dur, 0.16, when);
    tone('sine', f * wob * 1.004, f * wob * 1.004, dur * 0.8, 0.055, when);
    tone('sine', f * 2.76, f * 2.76, dur * 0.3, 0.03, when);
  });
}

/** Clashing pairs of notes (tritones) sliding down, over a low rumble. */
export function fail() {
  const { tone } = K;
  [
    [311, 440],
    [294, 415],
    [208, 294],
  ].forEach(([lo, hi], i) => {
    const last = i === 2;
    const dur = last ? 1.4 : 0.32;
    const drop = last ? 0.85 : 0.96;
    tone('triangle', lo, lo * drop, dur, 0.2, i * 0.28);
    tone('sawtooth', hi, hi * drop, dur, 0.06, i * 0.28);
  });
  tone('sine', 70, 42, 1.8, 0.2);
}
