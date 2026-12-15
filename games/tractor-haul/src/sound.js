// All sounds are made with WebAudio at run time (no audio files): tractor engine, pumpkin crack,
// thud, win / fail jingles and a button click. Browsers only allow audio after a user gesture,
// so the audio context is created on the first key press or tap.

import { HORROR } from './theme.js';
import * as NightSound from './horror-sound.js';

let ac = null;
let master = null;
let engine = null;
let muted = false;
let held = false; // the portal stopped the game: silence until it resumes
let noiseBuf = null;
const VOLUME = 1;

function init() {
  if (held) return;
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  // soften everything: cut the harsh top end and even out loud peaks
  const tame = ac.createBiquadFilter();
  tame.type = 'lowpass';
  tame.frequency.value = 3800;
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
  engine = makeEngine();
  if (HORROR) NightSound.start({ ac, master, noise, tone });
}
addEventListener('keydown', init);
addEventListener('pointerdown', init);
addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend();
  else if (!held) ac.resume();
});

/** Stops every sound while held, apart from the player's own mute setting. */
export function setHeld(on) {
  held = on;
  if (!ac) return;
  if (held) ac.suspend();
  else if (!document.hidden) ac.resume();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : VOLUME, ac.currentTime, 0.02);
}

// ---------- engine: two detuned low oscillators, low-passed, with a "putt-putt" amplitude wobble ----------
function makeEngine() {
  const out = ac.createGain();
  out.gain.value = 0;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;
  filter.Q.value = 0.7;
  const chug = ac.createGain(); // modulated by the LFO
  chug.gain.value = 0.6;
  const a = ac.createOscillator();
  a.type = 'triangle';
  const b = ac.createOscillator();
  b.type = 'sine';
  a.connect(chug);
  b.connect(chug);
  chug.connect(filter);
  filter.connect(out);
  out.connect(master);
  const lfo = ac.createOscillator();
  lfo.type = 'sine';
  const depth = ac.createGain();
  depth.gain.value = 0.25;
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
  if (HORROR) return NightSound.setEngine(rpm, load, on);
  const t = ac.currentTime;
  const f = 42 + rpm * 40 + load * 8;
  engine.a.frequency.setTargetAtTime(f, t, 0.12);
  engine.b.frequency.setTargetAtTime(f * 0.501, t, 0.12);
  engine.lfo.frequency.setTargetAtTime(6 + rpm * 10 + load * 3, t, 0.12);
  engine.filter.frequency.setTargetAtTime(220 + load * 260 + rpm * 160, t, 0.15);
  engine.out.gain.setTargetAtTime(on ? 0.05 + load * 0.035 : 0, t, on ? 0.15 : 0.05);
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
    if (HORROR) return NightSound.crack();
    noise(0.07, 'bandpass', 1100, 1.2, 0.18); // the snap
    noise(0.25, 'lowpass', 450, 0.8, 0.3, 0.01); // the squish
    tone('sine', 140, 50, 0.22, 0.35); // the thump
  },
  thud() {
    if (!ac) return;
    tone('sine', 110, 55, 0.16, 0.3);
    noise(0.08, 'lowpass', 300, 0.8, 0.14);
  },
  win() {
    if (!ac) return;
    if (HORROR) return NightSound.win();
    [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f, 0.4, 0.31, i * 0.11));
    tone('sine', 1319, 1319, 0.6, 0.18, 0.44);
  },
  fail() {
    if (!ac) return;
    if (HORROR) return NightSound.fail();
    [392, 330, 262].forEach((f, i) => tone('triangle', f, f * 0.97, 0.35, 0.42, i * 0.17));
  },
  click() {
    if (!ac) return;
    tone('sine', 700, 560, 0.06, 0.27);
  },
};
