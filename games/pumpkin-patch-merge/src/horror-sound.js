// Horror-only sounds (WebAudio, no files): the graveyard patch at midnight. Every call site in sound.js is a
// one-line `if (HORROR) ...`, so the normal game never runs any of this.
// - An echo (a convolver with a made-up 2.2 s outdoor tail) on every sound.
// - Background: a low drone a tritone apart, wind that howls up and down, and now and then an owl, a crow, a
//   far-off church bell, a creaking branch or a distant howl.
// - One-shots (same names as sound.js sfx): dry leaves and grave-soil thuds, hollow wooden knocks for merges on a
//   minor scale, a low chuckle for a prize pumpkin, a tiny root shriek when weeds are torn out, bone rattles in the
//   bag, dull old coins, a church bell for a filled order, a heartbeat as the patch fills, funeral bells for stars,
//   a minor music box for a win and a dissonant sting for a loss.

let ac = null;
let bus = null; // the game's sound bus (mute → master chain)
let amb = null; // background
let verbIn = null; // only the echo
let noiseBuf = null;

const rand = (a, b) => a + Math.random() * (b - a);
const semi = (f, n) => f * 2 ** (n / 12);
// A minor with a flat second (phrygian): dark, a little Halloween
const DARK = [220, 233.08, 261.63, 293.66, 329.63, 349.23, 392, 440, 466.16, 523.25, 587.33, 659.25];

/** Called once from sound.js init. o = { ac, master, bus, noiseBuf }. */
export function start(o) {
  ({ ac, bus, noiseBuf } = o);
  const len = Math.floor(ac.sampleRate * 2.2);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += (Math.random() * 2 - 1 - lp) * (0.45 - t * 0.38);
      d[i] = lp * (1 - t) ** 3 * (i < ac.sampleRate * 0.02 ? i / (ac.sampleRate * 0.02) : 1);
    }
  }
  const verb = ac.createConvolver();
  verb.buffer = ir;
  const wet = ac.createGain();
  wet.gain.value = 0.5;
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
  setInterval(schedule, 500);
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

/** A bell: inharmonic partials with a long ring. */
function bell(f, gain, when = 0, dur = 1.8, dest = bus) {
  tone('sine', f, f * 0.998, dur, gain, when, 0.003, dest);
  tone('sine', f * 2.0, f * 2.0, dur * 0.7, gain * 0.5, when, 0.003, dest);
  tone('sine', f * 2.4, f * 2.4, dur * 0.55, gain * 0.35, when, 0.003, dest);
  tone('sine', f * 3.0, f * 3.0, dur * 0.4, gain * 0.25, when, 0.003, dest);
  tone('sine', f * 4.2, f * 4.2, dur * 0.25, gain * 0.15, when, 0.003, dest);
  tone('sine', f * 0.5, f * 0.5, dur * 1.1, gain * 0.4, when, 0.01, dest);
}

/** A hollow wooden knock (a coffin lid, a carved pumpkin): a low thump with a woody resonance. */
function knock(f, gain, when = 0) {
  tone('sine', f * 1.6, f, 0.09, gain, when, 0.002);
  tone('triangle', f * 2.7, f * 2.6, 0.06, gain * 0.35, when, 0.002);
  noise(0.04, 'bandpass', f * 6, 2, gain * 0.3, when);
}

/** Muffled grave soil: a low, damp thud. */
function thud(gain, when = 0, f = 110) {
  tone('sine', f, f * 0.6, 0.16, gain, when, 0.004);
  noise(0.09, 'lowpass', 450, 0.7, gain * 0.5, when);
}

/** A gain that follows a list of points (0..1) spread over dur seconds. */
function envelope(g, t, dur, pts, peak) {
  const curve = new Float32Array(pts.map((p) => Math.max(0.0001, p * peak)));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.setValueCurveAtTime(curve, t, dur);
}

/** A voice-like sound: a sawtooth through two vowel formants (f1, f2), gain shaped by pts. */
function voice(f0, f0end, dur, formants, pts, peak, dest = bus, when = 0, vibrato = 0) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f0end, t + dur);
  let vib = null;
  if (vibrato) {
    vib = ac.createOscillator();
    vib.frequency.value = 5.5;
    const vd = ac.createGain();
    vd.gain.value = vibrato;
    vib.connect(vd);
    vd.connect(o.frequency);
    vib.start(t);
    vib.stop(t + dur + 0.05);
  }
  const g = ac.createGain();
  envelope(g, t, dur, pts, peak);
  for (const [f, q] of formants) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    o.connect(bp);
    bp.connect(g);
  }
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// ---------- background ----------
function drone() {
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 300;
  const g = ac.createGain();
  g.gain.value = 0.014;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.05;
  const depth = ac.createGain();
  depth.gain.value = 0.007;
  lfo.connect(depth);
  depth.connect(g.gain);
  lfo.start();
  for (const [type, f, v] of [['sine', 49, 1], ['sine', 49.3, 0.8], ['sine', 69.3, 0.45], ['triangle', 36.7, 0.5]]) {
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
  windF.frequency.value = 420;
  windF.Q.value = 3;
  windG = ac.createGain();
  windG.gain.value = 0.03;
  src.connect(windF);
  windF.connect(windG);
  windG.connect(amb);
  src.start();
}

const next = { wind: 0, owl: 6, crow: 15, bell: 30, creak: 20, howl: 40 };
let clock = 0;
function schedule() {
  if (!ac || ac.state !== 'running') return;
  clock += 0.5;
  const t = ac.currentTime;
  if (clock >= next.wind) {
    // the wind howls: the band slides up and down with the gusts
    windF.frequency.setTargetAtTime(rand(250, 800), t, 1.0);
    windG.gain.setTargetAtTime(rand(0.015, 0.075), t, 1.4);
    next.wind = clock + rand(2, 5);
  }
  if (clock >= next.owl) {
    owl();
    next.owl = clock + rand(14, 28);
  }
  if (clock >= next.crow) {
    crow();
    next.crow = clock + rand(18, 35);
  }
  if (clock >= next.bell) {
    farBell();
    next.bell = clock + rand(40, 70);
  }
  if (clock >= next.creak) {
    creak();
    next.creak = clock + rand(16, 30);
  }
  if (clock >= next.howl) {
    howl();
    next.howl = clock + rand(45, 80);
  }
}

/** An owl: "hoo … hoo-hoo", soft and far. */
function owl() {
  const f = rand(330, 380);
  const pan = ac.createStereoPanner();
  pan.pan.value = rand(-0.8, 0.8);
  pan.connect(amb);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  lp.connect(pan);
  for (const [w, d] of [[0, 0.42], [0.62, 0.18], [0.84, 0.5]]) {
    tone('sine', f * 1.04, f * 0.94, d, 0.035, w, 0.06, lp);
    tone('sine', f * 2.08, f * 1.88, d, 0.006, w, 0.06, lp);
  }
}

/** A crow cawing two or three times: a harsh nasal "kaaw". */
function crow() {
  const n = 2 + Math.floor(Math.random() * 2);
  const pan = ac.createStereoPanner();
  pan.pan.value = rand(-0.9, 0.9);
  pan.connect(amb);
  for (let i = 0; i < n; i++) {
    const f = rand(560, 640);
    voice(f, f * 0.8, 0.28, [[1300, 5], [2300, 6]], [0, 0.8, 1, 0.9, 0.7, 0.4, 0], 0.03, pan, i * 0.42, 12);
  }
}

/** A church bell far away: one slow, dark stroke, mostly echo. */
function farBell() {
  bell(rand(98, 110), 0.025, 0, 3.5, verbIn);
  bell(rand(98, 110), 0.012, 0, 2.5, amb);
}

/** A branch creaking in the wind. */
function creak() {
  const t = ac.currentTime;
  const dur = rand(0.8, 1.4);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(rand(80, 105), t);
  o.frequency.linearRampToValueAtTime(rand(50, 70), t + dur);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = rand(800, 1200);
  bp.Q.value = 3;
  const g = ac.createGain();
  const pts = Array.from({ length: 40 }, (_, i) => (i === 0 || i === 39 ? 0 : (0.4 + Math.random() * 0.6) * Math.sin((i / 39) * Math.PI) ** 0.5));
  envelope(g, t, dur, pts, 0.035);
  o.connect(bp);
  bp.connect(g);
  g.connect(amb);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** A distant howl: an "oo" that rises, holds and falls away, mostly echo. */
function howl() {
  const f0 = rand(300, 360);
  const dur = rand(2.4, 3.2);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.connect(verbIn);
  const dry = ac.createGain();
  dry.gain.value = 0.3;
  lp.connect(dry);
  dry.connect(amb);
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(f0 * 0.8, t);
  o.frequency.exponentialRampToValueAtTime(f0 * 1.25, t + dur * 0.3);
  o.frequency.setValueAtTime(f0 * 1.25, t + dur * 0.6);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.85, t + dur);
  const g = ac.createGain();
  envelope(g, t, dur, [0, 0.4, 0.9, 1, 1, 0.9, 0.6, 0.2, 0], 0.03);
  o.connect(g);
  g.connect(lp);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// ---------- one-shots (same names as sound.js sfx) ----------
/** A plant pulled up: dry dead leaves and a soft knock. */
export function grab(tier = 1) {
  noise(0.08, 'bandpass', 2200, 1.2, 0.08);
  knock(semi(160, tier), 0.12);
}
export function place() {
  thud(0.26);
}
export function swap() {
  thud(0.24);
  thud(0.16, 0.08, 130);
}
/** Merge: a hollow knock and a dark note, higher for higher tiers and combos; a breath of wind for big ones. */
export function merge(tier, combo = 0) {
  const f = DARK[Math.min(DARK.length - 1, tier - 2 + Math.min(combo, 5))];
  knock(f * 0.5, 0.28);
  tone('triangle', f, f * 0.995, 0.5, 0.12, 0.03, 0.01);
  tone('sine', f * 1.5, f * 1.5, 0.35, 0.04, 0.03, 0.01);
  if (tier >= 5) noise(0.6, 'bandpass', 500, 2, 0.08, 0.05, 1500, bus, 0.25);
}
/** A prize pumpkin: a low chuckle ("heh heh heh") over a dark organ chord. */
export function prize() {
  for (let i = 0; i < 4; i++) {
    const f = 120 - i * 7;
    voice(f, f * 0.85, 0.2, [[650, 6], [1100, 7]], [0, 1, 0.8, 0.3, 0], 0.16, bus, 0.12 + i * 0.19);
  }
  for (const f of [110, 130.81, 155.56]) {
    const o = tone('sawtooth', f, f, 1.4, 0.035, 0.1, 0.15);
    o.detune.value = rand(-6, 6);
  }
}
/** Weeds torn out: a rip, and a tiny shriek from the roots. */
export function weeds() {
  noise(0.22, 'bandpass', 2600, 2, 0.15, 0, 600);
  voice(1400, 700, 0.3, [[1800, 6], [3000, 8]], [0, 1, 0.7, 0.3, 0], 0.05, bus, 0.04, 40);
  thud(0.12, 0.14, 90);
}
/** The bag: a thump and a rattle of bones. */
export function bag(rain = false) {
  const k = rain ? 0.6 : 1;
  tone('sine', 120, 75, 0.12, 0.22 * k);
  for (let i = 0; i < 4; i++) noise(0.03, 'bandpass', rand(1200, 2600), 6, rand(0.04, 0.07) * k, 0.03 + i * rand(0.02, 0.035));
}
export function land() {
  tone('triangle', rand(500, 620), 300, 0.05, 0.07);
  noise(0.06, 'lowpass', 800, 0.6, 0.06);
}
/** A plant thrown at its card: a ghostly whoosh. */
export function sell() {
  noise(0.35, 'bandpass', 400, 2, 0.12, 0, 1800, bus, 0.15);
}
/** An old, dull coin. */
export function coin(n = 0) {
  const f = semi(1046.5, Math.min(n, 4));
  tone('triangle', f, f * 0.99, 0.12, 0.08, 0, 0.002);
  bell(f * 0.5, 0.04, 0.02, 0.6);
}
/** An order filled: one stroke of a church bell. */
export function order() {
  bell(196, 0.11, 0.05, 2);
}
/** The patch is nearly full: a heartbeat (lub-dub), louder with each tick before the drop. */
let beat = 0;
let lastBeat = 0;
export function warn() {
  beat = ac.currentTime - lastBeat < 1.5 ? Math.min(beat + 1, 3) : 0;
  lastBeat = ac.currentTime;
  const k = 0.7 + beat * 0.15;
  tone('sine', 62, 42, 0.14, 0.5 * k, 0, 0.005);
  tone('sine', 58, 40, 0.12, 0.38 * k, 0.17, 0.005);
}
export function noRoom() {
  tone('sawtooth', 98, 92, 0.25, 0.06);
  tone('sawtooth', 103.8, 97, 0.25, 0.06);
  thud(0.25, 0, 80);
}
/** Stars: funeral bells in a minor chord. */
export function star(i) {
  bell([220, 261.63, 329.63][i] || 329.63, 0.16, 0, 1.6);
}
export function tick() {
  tone('triangle', 1500, 1400, 0.03, 0.03, 0, 0.002);
}
export function newBest() {
  [880, 1046.5, 1318.51].forEach((f, i) => bell(f, 0.05, i * 0.14, 1.0));
}
/** Survived the night: a slow minor music box over a low choir. */
export function win() {
  [440, 523.25, 659.25, 880, 783.99, 659.25].forEach((f, i) => {
    tone('sine', f, f, 0.9, 0.1, i * 0.14, 0.002);
    tone('sine', f * 2.76, f * 2.76, 0.4, 0.025, i * 0.14, 0.002);
  });
  for (const f of [110, 130.81, 164.81]) voice(f, f, 1.8, [[500, 5], [900, 6]], [0, 0.6, 1, 1, 0.8, 0.4, 0], 0.08, bus, 0.2, 3);
  bell(110, 0.07, 0.9, 2.2);
}
/** The patch overflowed: the night goes quiet for a moment, then a dissonant stab falls into the dark. */
// ---------- losing: a quiet dread swell, the shriek with the jump scare, the sting under "LOST" ----------
/** At the loss: the graveyard goes quiet (the background ducks) and a low swell rises, the calm before the scare. */
export function lose() {
  const t = ac.currentTime;
  amb.gain.cancelScheduledValues(t);
  amb.gain.setTargetAtTime(0.08, t, 0.08);
  amb.gain.setTargetAtTime(1, t + 2.4, 1.2); // back after the LOST card is up
  noise(0.47, 'lowpass', 120, 0.8, 0.3, 0, 600, bus, 0.42);
  tone('sine', 55, 44, 0.5, 0.22, 0, 0.34);
  screamNoise();
}

let screamBuf = null;
/** 1.5 s of noise for the shriek's breath, made once (at the first loss, before the scare). */
function screamNoise() {
  if (screamBuf) return screamBuf;
  screamBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.5), ac.sampleRate);
  const d = screamBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return screamBuf;
}

/**
 * The jump scare: the pumpkin splits open with a wet crack, a roar of fire whooshes out and a torn shriek
 * (rough voices through vowel formants, an "aw" tearing into "ee") rides over a heavy hit.
 */
export function scream() {
  if (!ac) return;
  const t = ac.currentTime;
  const dur = 1.3;
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.4, t + 0.025);
  out.gain.setValueAtTime(0.4, t + 0.55);
  out.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const grit = ac.createWaveShaper(); // soft clipping makes the voice tear
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 4);
  grit.curve = curve;
  const voice = ac.createGain();
  voice.gain.value = 0.5;
  voice.connect(grit);
  for (const [f, f1, q, g] of [
    [650, 380, 5, 1],
    [1000, 2300, 7, 0.7],
    [2500, 3100, 9, 0.35],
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
  // pitch: a deep start that jumps up, wavers, and sags as the breath runs out
  const vib = ac.createOscillator();
  vib.frequency.value = 7;
  const vibAmt = ac.createGain();
  vibAmt.gain.value = 34;
  vib.connect(vibAmt);
  for (const det of [1, 1.017, 0.984, 0.5]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300 * det, t);
    o.frequency.exponentialRampToValueAtTime(940 * det, t + 0.1);
    o.frequency.linearRampToValueAtTime(820 * det, t + 0.65);
    o.frequency.exponentialRampToValueAtTime(430 * det, t + dur);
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
  hp.frequency.value = 2000;
  hp.Q.value = 1.2;
  const ng = ac.createGain();
  ng.gain.value = 0.35;
  src.connect(hp);
  hp.connect(ng);
  ng.connect(out);
  src.start(t);
  src.stop(t + dur + 0.02);
  out.connect(bus);
  // the hit, the wet crack of the shell splitting, and the fire roaring out
  tone('sine', 90, 28, 0.6, 0.6);
  noise(0.09, 'bandpass', 900, 1.5, 0.5, 0, 300, bus, 0.002);
  noise(0.06, 'highpass', 2500, 0.7, 0.25, 0.02);
  noise(0.9, 'bandpass', 500, 0.7, 0.22, 0, 2400, bus, 0.05);
}

/** Under the dripping "LOST": a dissonant low stab falling into the dark and tritone bells. */
export function lost() {
  if (!ac) return;
  const t = ac.currentTime;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(180, t + 1.4);
  lp.connect(bus);
  for (const f of [55, 58.27, 82.41]) tone('sawtooth', f, f * 0.94, 1.5, 0.12, 0, 0.01, lp);
  bell(311.13, 0.1, 0.1, 1.6);
  bell(220, 0.1, 0.45, 2);
}
export function click() {
  tone('triangle', 420, 300, 0.06, 0.3);
  noise(0.025, 'bandpass', 1500, 1, 0.07);
}
export function nope() {
  tone('triangle', 170, 140, 0.08, 0.22);
}
/** Farm coins: old coins dropping into a pot. */
export function collect(n = 1) {
  const k = Math.min(8, 3 + Math.floor(Math.log2(1 + n)));
  for (let i = 0; i < k; i++) {
    const f = rand(900, 1300);
    tone('triangle', f, f * 0.98, 0.1, 0.05, i * 0.065, 0.002);
  }
  bell(196, 0.05, 0.1, 1.2);
}
/** A decoration bought: a creaking register and a low bell. */
export function buy() {
  creakShort();
  bell(261.63, 0.09, 0.12, 1.2);
  knock(140, 0.2, 0.25);
}
function creakShort() {
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(110, t);
  o.frequency.linearRampToValueAtTime(70, t + 0.3);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1000;
  bp.Q.value = 3;
  const g = ac.createGain();
  envelope(g, t, 0.3, [0, 0.8, 0.5, 1, 0.6, 0.9, 0], 0.06);
  o.connect(bp);
  bp.connect(g);
  g.connect(bus);
  o.start(t);
  o.stop(t + 0.35);
}
