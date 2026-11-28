// Horror-only sounds (WebAudio, no files): the arena abandoned at midnight. sound.js calls into this only behind
// `if (HORROR)`, so the normal game never runs any of it. The engines, tyres and hits stay as they are (they tell the
// player what is happening); what changes is the place and the cues.
// - An echo (a convolver with a made-up 2.6 s tail, like an empty stadium) on every sound.
// - Background: a low drone a tritone apart, wind that howls up and down, and now and then a crow, a far-off howl,
//   chains rattling, a whisper or a creaking floodlight pole. Thunder when lightning strikes (horror.js).
// - The crowd in the stands is dead: a murmur of whispers, and at a knockout a ghostly choir that wails.
// - Cues (same names as sound.js sfx): church bell tolls for 3-2-1, a deep bell and a wail for GO, a heartbeat for the
//   last 10 seconds, a funeral bell for the end, a minor music box for a win, a low toll for the LOST card, dull old
//   coins, wooden knocks for the menus, rattling chains for a buy, a low chuckle for the player's knockouts.
// - The jump scare (horror-scare.js): swell() before it, scream() on the hit.
// A function here returns 'both' when the normal sound should play too (with this one on top).

let ac = null;
let bus = null; // all sounds (mute → master chain)
let uiBus = null;
let noiseBuf = null;
let amb = null;
let choir = null;
let whisper = null;

const rand = (a, b) => a + Math.random() * (b - a);
const semi = (f, n) => f * 2 ** (n / 12);

/** Called once from sound.js init. o = { ac, master, bus, uiBus, noiseBuf }. */
export function start(o) {
  ({ ac, bus, uiBus, noiseBuf } = o);
  const len = Math.floor(ac.sampleRate * 2.6);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += (Math.random() * 2 - 1 - lp) * (0.5 - t * 0.42);
      d[i] = lp * (1 - t) ** 3 * (i < ac.sampleRate * 0.03 ? i / (ac.sampleRate * 0.03) : 1);
    }
  }
  const verb = ac.createConvolver();
  verb.buffer = ir;
  const wet = ac.createGain();
  wet.gain.value = 0.35;
  verb.connect(wet);
  wet.connect(o.master);
  bus.connect(verb);
  amb = ac.createGain();
  amb.gain.value = 0.0001;
  amb.gain.setTargetAtTime(1, ac.currentTime + 0.3, 1.5); // fades in
  amb.connect(o.master);
  amb.connect(verb);
  drone();
  wind();
  crowdLoops();
  setInterval(schedule, 500);
}

// ---------- helpers ----------
function tone(type, f0, f1, dur, gain, dest = bus, when = 0, attack = 0.006) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
  return o;
}

function noise(dur, type, freq, q, gain, dest = bus, when = 0, f1 = null, attack = null) {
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
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + (attack ?? Math.min(0.02, dur * 0.3)));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.02);
}

/** A church bell: inharmonic partials with a long ring. */
function bell(f, gain, dest = uiBus, when = 0, dur = 2) {
  tone('sine', f, f * 0.998, dur, gain, dest, when, 0.003);
  tone('sine', f * 2.0, f * 2.0, dur * 0.7, gain * 0.5, dest, when, 0.003);
  tone('sine', f * 2.4, f * 2.4, dur * 0.55, gain * 0.35, dest, when, 0.003);
  tone('sine', f * 3.0, f * 3.0, dur * 0.4, gain * 0.25, dest, when, 0.003);
  tone('sine', f * 4.2, f * 4.2, dur * 0.25, gain * 0.15, dest, when, 0.003);
  tone('sine', f * 0.5, f * 0.5, dur * 1.1, gain * 0.4, dest, when, 0.01);
}

/** A hollow wooden knock. */
function knock(f, gain, dest = uiBus, when = 0) {
  tone('sine', f * 1.6, f, 0.09, gain, dest, when, 0.002);
  tone('triangle', f * 2.7, f * 2.6, 0.06, gain * 0.35, dest, when, 0.002);
  noise(0.04, 'bandpass', f * 6, 2, gain * 0.3, dest, when);
}

/** One heartbeat: lub-dub. */
function heart(gain, dest = uiBus, when = 0) {
  tone('sine', 70, 42, 0.14, gain, dest, when, 0.004);
  tone('sine', 62, 38, 0.12, gain * 0.7, dest, when + 0.17, 0.004);
}

/** A ghostly voice: a sine with slow vibrato through a vowel-like band. */
function wail(f, dur, gain, dest = bus, when = 0, slide = 0.85) {
  const t = ac.currentTime + when;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  const vib = ac.createOscillator();
  vib.frequency.value = 5.5;
  const vg = ac.createGain();
  vg.gain.value = f * 0.025;
  vib.connect(vg);
  vg.connect(o.frequency);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 700;
  bp.Q.value = 4;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(bp);
  bp.connect(g);
  g.connect(dest);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.05);
  vib.stop(t + dur + 0.05);
}

// ---------- background ----------
function drone() {
  for (const [f, g] of [
    [55, 0.019],
    [77.78, 0.011],
    [110.4, 0.005],
  ]) {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const gg = ac.createGain();
    gg.gain.value = g;
    const lfo = ac.createOscillator();
    lfo.frequency.value = rand(0.05, 0.12);
    const lg = ac.createGain();
    lg.gain.value = g * 0.6;
    lfo.connect(lg);
    lg.connect(gg.gain);
    o.connect(gg);
    gg.connect(amb);
    o.start();
    lfo.start();
  }
}

let windF = null, windG = null;
function wind() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  windF = ac.createBiquadFilter();
  windF.type = 'bandpass';
  windF.frequency.value = 500;
  windF.Q.value = 3;
  windG = ac.createGain();
  windG.gain.value = 0.02;
  src.connect(windF);
  windF.connect(windG);
  windG.connect(amb);
  src.start();
}

/** The dead crowd: a whisper bed, and a choir that wails at a knockout. */
function crowdLoops() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 3200;
  f.Q.value = 1.5;
  whisper = ac.createGain();
  whisper.gain.value = 0;
  src.connect(f);
  f.connect(whisper);
  whisper.connect(bus);
  src.start();
  // the choir: four voices on a minor chord with a tritone on top
  choir = ac.createGain();
  choir.gain.value = 0;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 650;
  bp.Q.value = 3;
  for (const n of [0, 3, 6, 12]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = semi(196, n);
    o.detune.value = rand(-12, 12);
    const vib = ac.createOscillator();
    vib.frequency.value = rand(4.5, 6);
    const vg = ac.createGain();
    vg.gain.value = 4;
    vib.connect(vg);
    vg.connect(o.frequency);
    o.connect(bp);
    o.start();
    vib.start();
  }
  bp.connect(choir);
  choir.connect(bus);
}

let gust = 0;
/** Called by sound.js every frame instead of the normal crowd: cheer 0..1, the match bus gain follows the mode. */
export function crowd(dt, cheer, worldGain) {
  if (!ac) return;
  const t = ac.currentTime;
  gust += dt;
  const s = 0.5 + 0.5 * Math.sin(gust * 0.21) * Math.sin(gust * 0.067 + 1);
  windF.frequency.setTargetAtTime(300 + s * 700, t, 0.4);
  windG.gain.setTargetAtTime(0.008 + s * 0.019, t, 0.4);
  whisper.gain.setTargetAtTime((0.004 + 0.003 * s) * worldGain, t, 0.3);
  choir.gain.setTargetAtTime(0.03 * cheer * cheer * worldGain, t, 0.15);
}

let nextAmb = 4;
function schedule() {
  if (!ac || ac.state !== 'running') return;
  nextAmb -= 0.5;
  if (nextAmb > 0) return;
  nextAmb = rand(5, 11);
  const pick = Math.floor(Math.random() * 5);
  const g = 0.5;
  if (pick === 0) crow(g);
  else if (pick === 1) howl(g);
  else if (pick === 2) chains(0.06, amb);
  else if (pick === 3) whisperLine(g);
  else creak(g);
}

function crow(g) {
  const n = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    const w = i * 0.32;
    tone('sawtooth', 820, 560, 0.22, 0.03 * g, amb, w, 0.01);
    noise(0.2, 'bandpass', 1500, 3, 0.03 * g, amb, w);
  }
}
function howl(g) {
  wail(rand(330, 420), 2.6, 0.04 * g, amb, 0, 0.7);
}
function chains(gain, dest) {
  for (let i = 0; i < 9; i++) {
    const w = i * rand(0.03, 0.07);
    tone('triangle', rand(2200, 3600), rand(1800, 3000), 0.05, gain, dest, w, 0.002);
    noise(0.03, 'highpass', 4000, 1, gain * 0.5, dest, w);
  }
}
function whisperLine(g) {
  for (let i = 0; i < 4; i++) noise(rand(0.15, 0.3), 'bandpass', rand(2500, 4200), 6, 0.05 * g, amb, i * 0.22 + rand(0, 0.08));
}
function creak(g) {
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(90, t);
  o.frequency.linearRampToValueAtTime(140, t + 0.8);
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 900;
  f.Q.value = 8;
  const gg = ac.createGain();
  gg.gain.setValueAtTime(0.0001, t);
  gg.gain.exponentialRampToValueAtTime(0.05 * g, t + 0.1);
  gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(f);
  f.connect(gg);
  gg.connect(amb);
  o.start(t);
  o.stop(t + 1);
}

/** Thunder after a lightning flash: a crack, then a long low roll. */
export function thunder() {
  if (!ac) return;
  const d = rand(0.15, 0.6);
  noise(0.35, 'highpass', 1200, 0.7, 0.12, amb, d);
  noise(3.2, 'lowpass', 300, 0.8, 0.35, amb, d + 0.05, 60, 0.25);
  tone('sine', 55, 30, 2.5, 0.2, amb, d + 0.1, 0.2);
}

// ---------- the jump scare (horror-scare.js) ----------
/** The half second before it: a rising hiss and a low tone climbing, the ambience pulled down. */
export function swell() {
  if (!ac) return;
  const t = ac.currentTime;
  amb.gain.cancelScheduledValues(t);
  amb.gain.setValueAtTime(amb.gain.value, t);
  amb.gain.linearRampToValueAtTime(0.05, t + 0.4);
  amb.gain.setTargetAtTime(1, t + 2.6, 1.2); // back after the card is up
  noise(0.55, 'bandpass', 400, 3, 0.12, uiBus, 0, 3000, 0.5);
  tone('sawtooth', 60, 120, 0.55, 0.06, uiBus, 0, 0.5);
}

/** The hit: a shriek, glass shattering and a deep boom, loud (the compressor keeps it under 0 dB). */
export function scream() {
  if (!ac) return;
  // boom
  tone('sine', 110, 32, 0.9, 0.7, uiBus, 0, 0.004);
  noise(0.6, 'lowpass', 900, 0.8, 0.5, uiBus, 0, 80, 0.005);
  // glass: a crack and tinkling shards
  noise(0.18, 'highpass', 3500, 0.7, 0.45, uiBus, 0, null, 0.002);
  for (let i = 0; i < 9; i++) tone('triangle', rand(2600, 5200), rand(2400, 5000), 0.08, 0.05, uiBus, 0.04 + Math.random() * 0.45, 0.002);
  // the shriek: three voices sliding up and then down, a fast tremble, through a throat-like band
  for (const [f, d] of [[880, 0], [1046, 0.02], [1245, 0.04]]) {
    const t = ac.currentTime + d;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.7, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 1.1);
    const vib = ac.createOscillator();
    vib.frequency.value = 13;
    const vg = ac.createGain();
    vg.gain.value = f * 0.05;
    vib.connect(vg);
    vg.connect(o.frequency);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 1.4;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.02);
    g.gain.setTargetAtTime(0.18, t + 0.15, 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(bp);
    bp.connect(g);
    g.connect(uiBus);
    o.start(t);
    vib.start(t);
    o.stop(t + 1.25);
    vib.stop(t + 1.25);
  }
  noise(1.0, 'bandpass', 3000, 1.5, 0.2, uiBus, 0, 1200, 0.01);
}

// ---------- one-shots (same names as sound.js sfx) ----------
export const sfx = {
  /** The player's knockout: a low chuckle on top of the reward. */
  koMine() {
    for (let i = 0; i < 3; i++) {
      const w = 0.12 + i * 0.13;
      tone('sawtooth', 150 - i * 12, 120 - i * 12, 0.1, 0.05, uiBus, w, 0.01);
      noise(0.08, 'bandpass', 700, 4, 0.05, uiBus, w);
    }
    bell(semi(220, 3), 0.06, uiBus, 0, 1.4);
  },
  /** The player is wrecked: the normal groan plus a ghostly breath. */
  wrecked() {
    wail(260, 1.4, 0.04, uiBus, 0.15, 0.6);
    return 'both';
  },
  /** Any wreck: the blast, and a soul leaving it. */
  blast(p) {
    if (p.g > 0.3) wail(rand(500, 640), 1.0, 0.025 * p.g, p.dst, 0.15, 0.55);
    return 'both';
  },
  /** The item roulette: a music box. */
  roulette() {
    const notes = [12, 15, 19, 15, 18, 15, 12, 11];
    notes.forEach((n, i) => tone('sine', semi(440, n), semi(440, n), 0.12, 0.05, uiBus, i * 0.075, 0.002));
    bell(semi(440, 6), 0.05, uiBus, 0.68, 1.0);
  },
  charge(lvl) {
    tone('sine', semi(440, lvl === 1 ? 3 : 6) * 2, semi(440, lvl === 1 ? 3 : 6) * 2, 0.35, 0.06, uiBus, 0, 0.003);
  },
  spawn() {
    noise(0.8, 'bandpass', 2600, 2, 0.12, bus, 0, 300);
    wail(380, 0.8, 0.03, uiBus, 0, 1.3);
  },
  count() {
    bell(196, 0.13, uiBus, 0, 1.6);
  },
  go() {
    bell(98, 0.18, uiBus, 0, 2.6);
    wail(392, 1.6, 0.05, uiBus, 0.05, 0.6);
  },
  /** The last 10 seconds: a heartbeat, faster and louder at the end. */
  lastTen(s) {
    heart(s <= 3 ? 0.32 : 0.22);
    if (s <= 3) heart(0.28, uiBus, 0.5);
  },
  horn() {
    bell(73.4, 0.22, uiBus, 0, 3.5);
    bell(110, 0.1, uiBus, 0.02, 3);
  },
  /** A win: a music box in a minor key, slowing down. */
  win() {
    [0, 3, 7, 12, 15, 14, 12].forEach((n, i) => tone('sine', semi(523.25, n), semi(523.25, n), 0.5, 0.07, uiBus, 0.05 + i * (0.13 + i * 0.015), 0.003));
    bell(261.6, 0.06, uiBus, 1.1, 2.2);
  },
  /** The LOST card, after the jump scare: a low toll and a dissonant chord fading, softer than the scare. */
  lose() {
    bell(65.4, 0.16, uiBus, 0, 3.2);
    [0, 1, 6].forEach((n) => tone('sawtooth', semi(110, n), semi(110, n) * 0.97, 1.8, 0.025, uiBus, 0.05, 0.25));
    wail(330, 1.8, 0.025, uiBus, 0.3, 0.7);
  },
  coinTick() {
    tone('triangle', rand(1300, 1500), 1200, 0.05, 0.035, uiBus, 0, 0.002);
  },
  unlock() {
    [0, 3, 7, 10].forEach((n, i) => bell(semi(392, n), 0.05, uiBus, i * 0.12, 1.4));
  },
  click() {
    knock(210, 0.3);
  },
  tick() {
    knock(320, 0.12);
  },
  nope() {
    knock(130, 0.28);
    knock(115, 0.25, uiBus, 0.12);
  },
  buy() {
    chains(0.05, uiBus);
    bell(semi(392, 3), 0.06, uiBus, 0.1, 1.2);
  },
  equip() {
    knock(260, 0.2);
    tone('sawtooth', 120, 170, 0.3, 0.025, uiBus, 0.05, 0.05);
  },
  pause() {
    noise(0.4, 'lowpass', 1200, 0.8, 0.1, uiBus, 0, 200);
  },
  resume() {
    noise(0.4, 'lowpass', 200, 0.8, 0.1, uiBus, 0, 1200);
  },
};
