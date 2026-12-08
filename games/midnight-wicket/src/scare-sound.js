// The scares' sounds, one per cue name in scares.js. Made with Web Audio through sound.js (same volume, mute).
import { audioOut, noiseBuffer, now, tone, noise } from './sound.js';

export const scareSfx = {
  /** The ground breaking under him. */
  rumble: (t) => {
    noise(t, 1.2, { vol: 0.6, freq: 140, q: 0.8, type: 'lowpass', attack: 0.1 });
    tone(48, t, 1.2, { vol: 0.4, slideTo: 32 });
  },
  /** Clay hands closing on his legs: wet, heavy slaps. */
  grab: (t) => {
    for (let i = 0; i < 4; i++) noise(t + i * 0.05, 0.12, { vol: 0.5, freq: 500, q: 1.4, slideTo: 160, type: 'lowpass' });
  },
  /** A short, choked-off cry as he goes under. */
  choke: (t) => voice(t, 0.7, { from: 320, peak: 520, to: 180, vol: 0.25 }),
  /** Air tearing as a ghost flies at the camera. */
  rush: (t) => noise(t, 0.7, { vol: 0.5, freq: 400, q: 0.7, slideTo: 3500, attack: 0.45 }),
  shriek: (t) => voice(t, 0.6, { from: 900, peak: 1500, to: 700, vol: 0.32 }),
  /** Every fire goes out at once: a gust, then silence. */
  blowout: (t) => noise(t, 0.5, { vol: 0.7, freq: 900, q: 0.6, slideTo: 150, attack: 0.03 }),
  /** Whispers from all round in the dark. */
  whispers: (t) => {
    for (let i = 0; i < 26; i++) {
      noise(t + i * 0.035 + Math.random() * 0.03, 0.06 + Math.random() * 0.06, { vol: 0.08, freq: 2000 + Math.random() * 2600, q: 5, pan: Math.random() * 2 - 1 });
    }
  },
  /** The fires roar back up. */
  flare: (t) => {
    noise(t, 0.7, { vol: 0.6, freq: 300, q: 0.5, slideTo: 1200, attack: 0.05 });
    tone(70, t, 0.5, { vol: 0.3, slideTo: 40 });
  },
  /** Something deep and not human, as he is lifted. */
  groan: (t) => {
    tone(62, t, 1.3, { type: 'sawtooth', vol: 0.12, slideTo: 44, attack: 0.2 });
    noise(t, 1.3, { vol: 0.25, freq: 220, q: 2, slideTo: 120, attack: 0.3 });
  },
  scream: (t) => scream(t),
  /** The angry ghost: a deep, rough roar on a heavy hit. */
  roar: (t) => {
    rough(t, 1.2, [95, 140, 80], 0.5);
    noise(t, 1.0, { vol: 0.5, freq: 600, q: 1, slideTo: 250, attack: 0.02 });
    tone(55, t, 0.7, { vol: 0.6, slideTo: 30 });
  },
  /** The finale: a choir of whispers and a swelling drone as they gather. */
  gather: (t) => {
    scareSfx.whispers(t);
    scareSfx.whispers(t + 0.9);
    tone(41, t, 2.2, { vol: 0.35, attack: 1.6 });
    tone(43.6, t, 2.2, { vol: 0.25, attack: 1.6 });
  },
  /** The eater's jaws opening. */
  hiss: (t) => noise(t, 0.7, { vol: 0.35, freq: 3500, q: 1.2, type: 'highpass', attack: 0.4 }),
  /** The bite: bone cracking. */
  crunch: (t) => {
    for (let i = 0; i < 6; i++) noise(t + i * 0.035 + Math.random() * 0.02, 0.05, { vol: 0.9, freq: 1500 + Math.random() * 2500, q: 1.5 });
    tone(90, t, 0.25, { vol: 0.6, slideTo: 40 });
  },
  /** Blood. */
  gush: (t) => {
    noise(t, 0.9, { vol: 0.4, freq: 700, q: 2, slideTo: 250, attack: 0.02 });
    for (let i = 0; i < 4; i++) noise(t + 0.2 + i * 0.18, 0.1, { vol: 0.35, freq: 350, q: 3, type: 'lowpass' });
  },
};

/** Plays a cue now (nothing before the first tap, or while the sound is off). */
export function playScareCue(name) {
  const t = now();
  if (t !== null) scareSfx[name](t);
}

/** A rough, torn voice: sawtooth through a soft clipper and vowel formants. */
function rough(t, dur, [from, peak, to], vol) {
  const { ac, master } = audioOut();
  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  out.gain.setValueAtTime(vol, t + dur * 0.5);
  out.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const grit = ac.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 3.5);
  grit.curve = curve;
  for (const [f, q, g] of [[850, 5, 1], [1300, 7, 0.65], [2600, 9, 0.35]]) {
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = f;
    band.Q.value = q;
    const gain = ac.createGain();
    gain.gain.value = g * 2.2;
    grit.connect(band).connect(gain).connect(out);
  }
  const vibrato = ac.createOscillator();
  vibrato.frequency.value = 7.5;
  const depth = ac.createGain();
  depth.gain.value = peak * 0.03;
  vibrato.connect(depth);
  for (const detune of [1, 1.013, 0.988]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(from * detune, t);
    o.frequency.exponentialRampToValueAtTime(peak * detune, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(to * detune, t + dur);
    depth.connect(o.frequency);
    const g = ac.createGain();
    g.gain.value = 0.5;
    o.connect(g).connect(grit);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  vibrato.start(t);
  vibrato.stop(t + dur + 0.02);
  out.connect(master);
}

/** A human cry: the rough voice with breath in it. */
function voice(t, dur, { from, peak, to, vol }) {
  rough(t, dur, [from, peak, to], vol);
  noise(t, dur, { vol: vol * 0.8, freq: 2000, q: 1.2, attack: 0.02 });
}

/** The jump scare: a long, hoarse, wavering scream on a heavy hit (like the site's other horror games). */
function scream(t) {
  voice(t, 1.3, { from: 480, peak: 940, to: 560, vol: 0.4 });
  tone(95, t, 0.6, { vol: 0.6, slideTo: 30 });
  noise(t, 0.25, { vol: 0.8, freq: 2400, q: 1, slideTo: 300 });
  // a long breath of noise under it, so the scream fills the room
  const { ac, master } = audioOut();
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1100;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  src.connect(band).connect(g).connect(master);
  src.start(t);
  src.stop(t + 1.55);
}
