// All sounds are made with WebAudio at run time (no audio files). The sand is two noise layers whose loudness
// follows the grains: a bright hiss for grains in the air and a soft patter for grains landing (main.js feeds
// both every frame). The pitch of the patter rises as the target bottle fills, like a jar being filled.
// One-shots: glass taps when a bottle is picked up or set down, a cork pop, an undo swoosh, star chimes, win /
// lose jingles and button clicks. Browsers only allow audio after a user gesture, so the audio context is made
// on the first key press or tap. Everything runs through a low-pass and a gentle limiter so nothing is harsh.

import { HORROR } from './theme.js';
import * as NightSound from './horror-sound.js';

let ac = null;
let master = null; // mute
let bus = null; // scene volume (the title's demo is quieter)
let sand = null;
let muted = false;
let noiseBuf = null;
const VOLUME = 0.9;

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
  bus = ac.createGain();
  bus.gain.value = sceneVol;
  const tame = ac.createBiquadFilter();
  tame.type = 'lowpass';
  tame.frequency.value = 7000;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 10;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  bus.connect(master);
  master.connect(tame);
  tame.connect(comp);
  comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // sand is many tiny clicks, not a smooth hiss: buffers of sparse random impulses
  grainsDense = crackle(0.06);
  grainsSparse = crackle(0.006);
  sand = makeSand();
  if (HORROR) NightSound.start({ ac, master, bus, noiseBuf, grainsDense, grainsSparse });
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

let sceneVol = 1;
/** 1 while playing, lower behind the title. */
export function setSceneVolume(v) {
  sceneVol = v;
  if (bus) bus.gain.setTargetAtTime(v, ac.currentTime, 0.1);
}

// ---------- the sand: a hiss (grains in the air) and a patter (grains landing) ----------
let grainsDense = null;
let grainsSparse = null;
/** 2 s of clicks: each sample is a click (random height and sign) with chance `p`, else silence. */
function crackle(p) {
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) if (Math.random() < p) d[i] = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.7);
  return b;
}

function loopNoise(buf) {
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.start(0, Math.random() * 2);
  return src;
}

function makeSand() {
  // hiss: a fine, dense trickle of grains, high up
  const hs = loopNoise(grainsDense);
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2400;
  const hb = ac.createBiquadFilter();
  hb.type = 'lowpass';
  hb.frequency.value = 6500;
  const hiss = ac.createGain();
  hiss.gain.value = 0;
  hs.connect(hp);
  hp.connect(hb);
  hb.connect(hiss);
  hiss.connect(bus);
  // patter: grains hitting the sand below, separate little ticks lower down
  const ps = loopNoise(grainsSparse);
  const pb = ac.createBiquadFilter();
  pb.type = 'bandpass';
  pb.frequency.value = 1400;
  pb.Q.value = 1.2;
  const patter = ac.createGain();
  patter.gain.value = 0;
  ps.connect(pb);
  pb.connect(patter);
  patter.connect(bus);
  return { hiss, patter, pb, hp };
}

/**
 * Called every frame. air = grains in the air, landed = grains that landed this frame, fill = 0..1 how full the
 * bottle being poured into is, dt = frame time.
 */
export function setSand(air, landed, fill, dt) {
  if (HORROR) return NightSound.setSand(air, landed, fill, dt);
  if (!sand) return;
  const t = ac.currentTime;
  const flow = Math.min(1, air / 45);
  sand.hiss.gain.setTargetAtTime(flow * 0.3 * (0.85 + Math.random() * 0.3), t, 0.04);
  sand.hp.frequency.setTargetAtTime(2200 + flow * 900, t, 0.1);
  const rate = landed / Math.max(dt, 1 / 120); // grains per second
  const pat = Math.min(1, rate / 260);
  sand.patter.gain.setTargetAtTime(pat * 1.25 * (0.7 + Math.random() * 0.6), t, 0.02);
  sand.pb.frequency.setTargetAtTime(900 + fill * 1600, t, 0.15);
}

// ---------- one-shots ----------
function noise(dur, type, freq, q, gain, when = 0, f1 = null) {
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
  g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.02);
}

function tone(type, f0, f1, dur, gain, when = 0, attack = 0.006) {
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
  g.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** A small glass "tink": two partials that don't sit in a simple ratio, so it rings like glass. */
function glass(f, gain, when = 0, dur = 0.35) {
  tone('sine', f, f, dur, gain, when, 0.002);
  tone('sine', f * 2.76, f * 2.76, dur * 0.5, gain * 0.35, when, 0.002);
  tone('sine', f * 5.4, f * 5.4, dur * 0.25, gain * 0.12, when, 0.002);
}

let lastClink = 0;
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]; // C major pentatonic-ish

export const sfx = {
  /** A bottle is lifted off the shelf. */
  pick() {
    if (!ac) return;
    if (HORROR) return NightSound.pick();
    glass(1650 + Math.random() * 120, 0.2);
  },
  /** A bottle is set back down on the wooden shelf: a soft knock plus a glass ring. */
  down() {
    if (!ac) return;
    if (HORROR) return NightSound.down();
    tone('sine', 210, 150, 0.09, 0.22);
    noise(0.05, 'lowpass', 900, 0.7, 0.12);
    glass(1250 + Math.random() * 100, 0.06, 0.005, 0.25);
  },
  /** The bottle tips over the target: a little glass touch. */
  tip() {
    if (!ac) return;
    if (HORROR) return NightSound.tip();
    glass(2100 + Math.random() * 150, 0.05);
  },
  /** A finished bottle gets its cork: a dull pop. */
  cork(n = 0) {
    if (!ac) return;
    if (HORROR) return NightSound.cork(n);
    tone('sine', 520 + n * 25, 170, 0.11, 0.42);
    noise(0.06, 'bandpass', 1100, 1.2, 0.2);
    tone('triangle', 1200, 900, 0.05, 0.05, 0.01);
  },
  /** Undo: a soft backwards swoosh. */
  undo() {
    if (!ac) return;
    if (HORROR) return NightSound.undo();
    noise(0.28, 'bandpass', 600, 1.4, 0.18, 0, 2600);
    tone('sine', 440, 660, 0.18, 0.12, 0.05);
  },
  /** A tap that does nothing useful (e.g. a corked bottle): a dull tick. */
  nope() {
    if (!ac) return;
    if (HORROR) return NightSound.nope();
    tone('triangle', 240, 200, 0.07, 0.18);
  },
  /** Star i (0, 1, 2) appears on the result card. */
  star(i) {
    if (!ac) return;
    if (HORROR) return NightSound.star(i);
    const f = NOTES[2 + i * 2];
    tone('sine', f, f, 0.5, 0.26, 0, 0.004);
    tone('sine', f * 2, f * 2, 0.35, 0.07, 0.01, 0.004);
  },
  newBest() {
    if (!ac) return;
    if (HORROR) return NightSound.newBest();
    [1318.51, 1567.98, 2093].forEach((f, i) => glass(f, 0.08, i * 0.06, 0.4));
  },
  /** Sorted: a bright little run on glass and a warm chord under it. */
  win() {
    if (!ac) return;
    if (HORROR) return NightSound.win();
    [0, 2, 4, 5, 7].forEach((n, i) => glass(NOTES[n], 0.13, i * 0.08, 0.5));
    [261.63, 329.63, 392].forEach((f) => tone('triangle', f, f, 1.1, 0.07, 0.35, 0.03));
  },
  /** Out of moves / stuck: a falling three-note phrase and the bottles rattling. */
  lose() {
    if (!ac) return;
    if (HORROR) return NightSound.lose();
    [392, 349.23, 293.66].forEach((f, i) => tone('triangle', f, f * 0.98, 0.4, 0.26, 0.1 + i * 0.18));
    tone('sine', 110, 82, 0.6, 0.18, 0.45);
  },
  /** One glass clink while the bottles rattle (rate-limited). */
  clink() {
    if (!ac || ac.currentTime - lastClink < 0.045) return;
    lastClink = ac.currentTime;
    if (HORROR) return NightSound.clink();
    glass(1400 + Math.random() * 900, 0.04 + Math.random() * 0.03, 0, 0.18);
  },
  click() {
    if (!ac) return;
    if (HORROR) return NightSound.click();
    tone('sine', 760, 600, 0.07, 0.4);
    noise(0.02, 'highpass', 3000, 0.7, 0.08);
  },
};
