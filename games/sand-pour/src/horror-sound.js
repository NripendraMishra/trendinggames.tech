// Horror-only sounds (WebAudio, no files): the crypt. Every call site in sound.js is a one-line
// `if (HORROR) ...`, so the normal game never runs any of this.
// - An echo (a convolver with a made-up 2.8 s stone-room tail) on every sound.
// - Background: a low drone a tritone apart, wind that rises and falls, and now and then a drip, a creak, a
//   whisper or a far-off moan.
// - The sand: a dry, duller trickle, hollow bony ticks as it lands, and a faint breath that follows the stream.
// - One-shots: hollow glass, stone thuds, wax seals, funeral bells for stars, a music box for a win; for a loss
//   a quiet swell, the jump scare's shriek (horror-scare.js) and a dissonant sting under "LOST".

let ac = null;
let bus = null; // the game's sound bus (scene volume → mute → master chain)
let amb = null; // background, straight to master (same level on every screen)
let verbIn = null; // only the echo
let noiseBuf = null;
let sand = null;

const rand = (a, b) => a + Math.random() * (b - a);

/** Called once from sound.js init. o = { ac, master, bus, noiseBuf, grainsDense, grainsSparse }. */
export function start(o) {
  ({ ac, bus, noiseBuf } = o);
  // the crypt's echo: decaying, darkening noise
  const len = Math.floor(ac.sampleRate * 2.8);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += (Math.random() * 2 - 1 - lp) * (0.5 - t * 0.42); // duller as it dies away
      d[i] = lp * (1 - t) ** 2.6 * (i < ac.sampleRate * 0.012 ? i / (ac.sampleRate * 0.012) : 1);
    }
  }
  const verb = ac.createConvolver();
  verb.buffer = ir;
  const wet = ac.createGain();
  wet.gain.value = 0.55;
  verb.connect(wet);
  wet.connect(o.master);
  bus.connect(verb);
  verbIn = ac.createGain();
  verbIn.connect(verb);
  amb = ac.createGain();
  amb.gain.value = 0.0001;
  amb.gain.setTargetAtTime(1, ac.currentTime + 0.3, 1.5); // fades in
  amb.connect(o.master);
  amb.connect(verb);
  drone();
  wind();
  sand = makeSand(o.grainsDense, o.grainsSparse);
  setInterval(tick, 500);
}

// ---------- helpers ----------
function tone(type, f0, f1, dur, gain, when = 0, attack = 0.006, dest = bus) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
  return o;
}

function noise(dur, type, freq, q, gain, when = 0, f1 = null, dest = bus, attack = null) {
  const t = ac.currentTime + when;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + (attack ?? Math.min(0.02, dur * 0.3)));
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.02);
}

/** Hollow glass: the glass partials, lower and softer than the normal game's. */
function glass(f, gain, when = 0, dur = 0.5) {
  tone('sine', f, f, dur, gain, when, 0.002);
  tone('sine', f * 2.76, f * 2.76, dur * 0.45, gain * 0.3, when, 0.002);
  tone('sine', f * 5.4, f * 5.4, dur * 0.2, gain * 0.08, when, 0.002);
}

/** A bell: inharmonic partials with a long ring. */
function bell(f, gain, when = 0, dur = 1.8) {
  tone('sine', f, f * 0.998, dur, gain, when, 0.003);
  tone('sine', f * 2.0, f * 2.0, dur * 0.7, gain * 0.5, when, 0.003);
  tone('sine', f * 2.4, f * 2.4, dur * 0.55, gain * 0.35, when, 0.003);
  tone('sine', f * 3.0, f * 3.0, dur * 0.4, gain * 0.25, when, 0.003);
  tone('sine', f * 4.2, f * 4.2, dur * 0.25, gain * 0.15, when, 0.003);
  tone('sine', f * 0.5, f * 0.5, dur * 1.1, gain * 0.4, when, 0.01);
}

/** A gain that follows a list of points (0..1) spread over dur seconds. */
function envelope(g, t, dur, pts, peak) {
  const curve = new Float32Array(pts.map((p) => Math.max(0.0001, p * peak)));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.setValueCurveAtTime(curve, t, dur);
}

// ---------- background ----------
function drone() {
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 320;
  const g = ac.createGain();
  g.gain.value = 0.016;
  // a slow swell
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.06;
  const depth = ac.createGain();
  depth.gain.value = 0.008;
  lfo.connect(depth);
  depth.connect(g.gain);
  lfo.start();
  for (const [type, f, v] of [['sine', 55, 1], ['sine', 55.4, 0.8], ['sine', 77.8, 0.45], ['triangle', 41.2, 0.5]]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const og = ac.createGain();
    og.gain.value = v;
    o.connect(og);
    og.connect(lp);
    o.start();
  }
  lp.connect(g);
  g.connect(amb);
}

let windF = null;
let windG = null;
function wind() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  windF = ac.createBiquadFilter();
  windF.type = 'bandpass';
  windF.frequency.value = 380;
  windF.Q.value = 2.2;
  windG = ac.createGain();
  windG.gain.value = 0.03;
  src.connect(windF);
  windF.connect(windG);
  windG.connect(amb);
  src.start();
}

const next = { wind: 0, drip: 3, creak: 14, whisper: 9, moan: 22 };
let clock = 0;
function tick() {
  if (!ac || ac.state !== 'running') return;
  clock += 0.5;
  const t = ac.currentTime;
  if (clock >= next.wind) {
    windF.frequency.setTargetAtTime(rand(220, 650), t, 1.2);
    windG.gain.setTargetAtTime(rand(0.015, 0.07), t, 1.5);
    next.wind = clock + rand(2, 5);
  }
  if (clock >= next.drip) {
    drip();
    next.drip = clock + rand(3, 8);
  }
  if (clock >= next.creak) {
    creak();
    next.creak = clock + rand(18, 35);
  }
  if (clock >= next.whisper) {
    whisper();
    next.whisper = clock + rand(14, 28);
  }
  if (clock >= next.moan) {
    moan();
    next.moan = clock + rand(25, 45);
  }
}

function drip() {
  const f = rand(1300, 2000);
  tone('sine', f, f * 0.55, 0.09, 0.05, 0, 0.002, amb);
  tone('sine', f * 1.5, f * 0.8, 0.05, 0.015, 0.002, 0.002, verbIn);
}

/** A door or a coffin lid creaking somewhere: a rough low buzz that stutters. */
function creak() {
  const t = ac.currentTime;
  const dur = rand(0.9, 1.6);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(rand(70, 95), t);
  o.frequency.linearRampToValueAtTime(rand(45, 65), t + dur);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = rand(700, 1100);
  bp.Q.value = 3;
  const g = ac.createGain();
  const pts = Array.from({ length: 40 }, (_, i) => (i === 0 || i === 39 ? 0 : (0.4 + Math.random() * 0.6) * Math.sin((i / 39) * Math.PI) ** 0.5));
  envelope(g, t, dur, pts, 0.05);
  o.connect(bp);
  bp.connect(g);
  g.connect(amb);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Breathy syllables: noise through two vowel-like bands, in bumps. */
function whisper() {
  const t = ac.currentTime;
  const dur = rand(1.2, 2);
  const g = ac.createGain();
  const n = 48;
  const syl = Math.floor(rand(3, 6));
  const pts = Array.from({ length: n }, (_, i) => {
    const x = (i / (n - 1)) * syl;
    return i === 0 || i === n - 1 ? 0 : Math.sin((x % 1) * Math.PI) ** 2 * (0.6 + Math.random() * 0.4);
  });
  envelope(g, t, dur, pts, 0.06);
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  for (const [f, q] of [[rand(700, 1000), 6], [rand(2200, 2800), 4]]) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f, t);
    bp.frequency.linearRampToValueAtTime(f * rand(0.8, 1.2), t + dur);
    bp.Q.value = q;
    src.connect(bp);
    bp.connect(g);
  }
  // from one side
  const pan = ac.createStereoPanner();
  pan.pan.value = Math.random() < 0.5 ? -0.7 : 0.7;
  g.connect(pan);
  pan.connect(amb);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
}

/** A far-off moan: a voice-like "oo" sliding down, mostly echo. */
function moan() {
  const t = ac.currentTime;
  const dur = rand(2.2, 3.2);
  const f0 = rand(150, 190);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * 1.06, t + dur * 0.3);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + dur);
  const vib = ac.createOscillator();
  vib.frequency.value = 4.5;
  const vd = ac.createGain();
  vd.gain.value = 3;
  vib.connect(vd);
  vd.connect(o.frequency);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.03, t + dur * 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  for (const [f, q] of [[320, 6], [800, 8]]) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    o.connect(bp);
    bp.connect(g);
  }
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1200;
  g.connect(lp);
  lp.connect(verbIn);
  const dry = ac.createGain();
  dry.gain.value = 0.35;
  lp.connect(dry);
  dry.connect(amb);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.05);
  vib.stop(t + dur + 0.05);
}

// ---------- the sand ----------
function loop(buf) {
  const s = ac.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.start(0, Math.random() * 2);
  return s;
}

function makeSand(dense, sparse) {
  // a dry trickle, duller than the normal hiss
  const hb = ac.createBiquadFilter();
  hb.type = 'bandpass';
  hb.frequency.value = 1700;
  hb.Q.value = 0.7;
  const hiss = ac.createGain();
  hiss.gain.value = 0;
  loop(dense).connect(hb);
  hb.connect(hiss);
  hiss.connect(bus);
  // hollow, bony ticks as it lands
  const pb = ac.createBiquadFilter();
  pb.type = 'bandpass';
  pb.frequency.value = 600;
  pb.Q.value = 2.5;
  const patter = ac.createGain();
  patter.gain.value = 0;
  loop(sparse).connect(pb);
  pb.connect(patter);
  patter.connect(bus);
  // a faint breath riding on the stream
  const bf = ac.createBiquadFilter();
  bf.type = 'bandpass';
  bf.frequency.value = 900;
  bf.Q.value = 5;
  const breath = ac.createGain();
  breath.gain.value = 0;
  loop(noiseBuf).connect(bf);
  bf.connect(breath);
  breath.connect(bus);
  return { hiss, patter, pb, breath, bf };
}

export function setSand(air, landed, fill, dt) {
  if (!sand) return;
  const t = ac.currentTime;
  const flow = Math.min(1, air / 45);
  sand.hiss.gain.setTargetAtTime(flow * 0.32 * rand(0.85, 1.15), t, 0.05);
  const pat = Math.min(1, landed / Math.max(dt, 1 / 120) / 260);
  sand.patter.gain.setTargetAtTime(pat * 1.5 * rand(0.7, 1.3), t, 0.02);
  sand.pb.frequency.setTargetAtTime(450 + fill * 700, t, 0.15);
  sand.breath.gain.setTargetAtTime(flow * 0.06, t, 0.25);
  sand.bf.frequency.setTargetAtTime(700 + Math.sin(t * 1.3) * 250 + flow * 200, t, 0.3);
}

// ---------- one-shots (same names as sound.js sfx) ----------
export function pick() {
  glass(rand(880, 960), 0.2, 0, 0.7);
}
export function down() {
  tone('sine', 130, 70, 0.16, 0.32);
  noise(0.08, 'lowpass', 500, 0.7, 0.16);
  glass(rand(640, 700), 0.05, 0.005, 0.4);
}
export function tip() {
  glass(rand(1150, 1250), 0.05, 0, 0.4);
  noise(0.12, 'bandpass', 420, 3, 0.04);
}
/** A wax seal pressed on: a dull, wet thump and a low bell, a little higher for each seal. */
export function cork(n = 0) {
  tone('sine', 280, 85, 0.15, 0.42);
  noise(0.1, 'lowpass', 650, 1, 0.16);
  bell(110 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17, 19, 22][Math.min(9, n)] / 12), 0.06, 0.03, 1.4);
}
/** Undo: a whisper sucked backwards. */
export function undo() {
  noise(0.34, 'bandpass', 2600, 2, 0.2, 0, 500, bus, 0.3);
  tone('sine', 330, 220, 0.25, 0.08, 0.05);
}
export function nope() {
  tone('triangle', 170, 140, 0.07, 0.22);
  noise(0.025, 'highpass', 2200, 0.7, 0.06);
}
/** Stars: funeral bells in a minor chord. */
export function star(i) {
  bell([196, 233.08, 293.66][i] || 293.66, 0.2, 0, 1.6);
}
export function newBest() {
  [1174.66, 1396.91, 1760].forEach((f, i) => glass(f, 0.07, i * 0.14, 0.9));
}
/** Sorted: a slow minor music box over a low choir. */
export function win() {
  [440, 523.25, 659.25, 880, 783.99, 659.25].forEach((f, i) => glass(f, 0.1, i * 0.13, 0.9));
  for (const f of [110, 130.81, 164.81]) {
    const o = tone('sawtooth', f, f, 1.8, 0.03, 0.2, 0.5);
    o.detune.value = rand(-8, 8);
  }
  bell(110, 0.08, 0.9, 2.2);
}
// ---------- losing: a quiet dread swell, the scream with the jump scare, the sting under "LOST" ----------
/** At the loss: the crypt goes quiet (the background ducks) and a low swell rises, the calm before the scare. */
export function lose() {
  const t = ac.currentTime;
  amb.gain.cancelScheduledValues(t);
  amb.gain.setTargetAtTime(0.08, t, 0.08);
  amb.gain.setTargetAtTime(1, t + 2.2, 1.2); // back after the LOST card is up
  noise(0.42, 'lowpass', 120, 0.8, 0.3, 0, 600, bus, 0.38);
  tone('sine', 55, 46, 0.45, 0.22, 0, 0.3);
  screamNoise();
}

let screamBuf = null;
/** 1.5 s of noise for the scream's breath, made once (at the first loss, before the scare). */
function screamNoise() {
  if (screamBuf) return screamBuf;
  screamBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.5), ac.sampleRate);
  const d = screamBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return screamBuf;
}

/** The jump scare: a torn, wavering shriek (three rough voices through vowel formants) on a heavy hit. */
export function scream() {
  if (!ac) return;
  const t = ac.currentTime;
  const dur = 1.25;
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.4, t + 0.025);
  out.gain.setValueAtTime(0.4, t + 0.5);
  out.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const grit = ac.createWaveShaper(); // soft clipping makes the voice tear
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 3.5);
  grit.curve = curve;
  const voice = ac.createGain();
  voice.gain.value = 0.5;
  voice.connect(grit);
  // an "ah" turning into "ee" as it goes on
  for (const [f, f1, q, g] of [
    [800, 420, 5, 1],
    [1250, 2100, 7, 0.65],
    [2700, 3000, 9, 0.35],
  ]) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f, t);
    bp.frequency.linearRampToValueAtTime(f1, t + dur);
    bp.Q.value = q;
    const bg = ac.createGain();
    bg.gain.value = g * 2.2;
    grit.connect(bp);
    bp.connect(bg);
    bg.connect(out);
  }
  // pitch: jumps up, wavers, sags as the breath runs out
  const vib = ac.createOscillator();
  vib.frequency.value = 8;
  const vibAmt = ac.createGain();
  vibAmt.gain.value = 30;
  vib.connect(vibAmt);
  for (const det of [1, 1.014, 0.987]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520 * det, t);
    o.frequency.exponentialRampToValueAtTime(1020 * det, t + 0.08);
    o.frequency.linearRampToValueAtTime(900 * det, t + 0.6);
    o.frequency.exponentialRampToValueAtTime(540 * det, t + dur);
    vibAmt.connect(o.frequency);
    o.connect(voice);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  vib.start(t);
  vib.stop(t + dur + 0.02);
  // breath: hiss in the upper formant
  const src = ac.createBufferSource();
  src.buffer = screamNoise();
  const hp = ac.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 2200;
  hp.Q.value = 1.2;
  const ng = ac.createGain();
  ng.gain.value = 0.35;
  src.connect(hp);
  hp.connect(ng);
  ng.connect(out);
  src.start(t);
  src.stop(t + dur + 0.02);
  out.connect(bus);
  // the hit under it, and a burst of sand hissing out
  tone('sine', 95, 30, 0.6, 0.6);
  noise(0.5, 'bandpass', 4200, 0.8, 0.25, 0, 1200, bus, 0.01);
}

/** Under the dripping "LOST": a dissonant low stab falling into the dark, and a tritone bell. */
export function lost() {
  if (!ac) return;
  const t = ac.currentTime;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(180, t + 1.4);
  lp.connect(bus);
  for (const f of [55, 58.27, 82.41]) tone('sawtooth', f, f * 0.94, 1.5, 0.12, 0, 0.01, lp);
  bell(311.13, 0.12, 0.1, 1.6);
  bell(220, 0.12, 0.45, 2);
  noise(1.2, 'bandpass', 300, 1, 0.08, 0, 1200, bus, 0.6);
}
/** A rattle while the bottles shake: dry, bony clicks. */
export function clink() {
  noise(0.035, 'bandpass', rand(1100, 2400), 5, rand(0.035, 0.065));
  tone('triangle', rand(500, 800), 300, 0.03, 0.025);
}
export function click() {
  tone('triangle', 420, 300, 0.06, 0.32);
  noise(0.025, 'bandpass', 1500, 1, 0.08);
}
