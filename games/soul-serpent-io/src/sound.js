// Sounds, all made with WebAudio at run time (no audio files).
// Game: a pop when a player eats (it climbs a scale while the player keeps eating fast; big food adds a gulp),
// a whoosh while a player boosts, a crunch for deaths on screen (louder the nearer), a crash when a player dies,
// a chime for a player's kill, a tick each second in the last 10 of a solo match, and a win / lost / survived phrase.
// Menus: a click. Classic plays a fair tune (dholak, a drone and a shehnai-like reed); horror plays the graveyard
// (haunt.js: wind, drone, whispers, a bell, thunder and a heartbeat). Browsers only allow audio after a user gesture, so the audio starts on the first key press or click.
import { HORROR } from './theme.js';
import { startHaunt } from './haunt.js';
import * as ScareSound from './scare-sound.js';

const VOLUME = 0.8;
const COMBO_GAP = 0.4; // seconds: eats closer than this climb the scale
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // pentatonic steps for the eat combo
const HEAR = 900; // world px: deaths further from the camera than this are not heard

let ac = null;
let master = null;
let sfx = null;
let musicBus = null;
let noiseBuf = null;
let boost = null;
let haunt = null; // the graveyard's frame(), horror only
let hushUntil = 0; // the music stays down until then (the jump scare)
const HUSH = 2.6; // seconds of hush from the scare's start
let muted = false;
let combo = 0;
let lastEat = -1;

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
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 8;
  master.connect(comp);
  comp.connect(ac.destination);
  sfx = ac.createGain();
  sfx.connect(master);
  musicBus = ac.createGain();
  musicBus.gain.value = 0.55;
  musicBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  boost = makeBoostLoop();
  if (HORROR) haunt = startHaunt({ ac, out: musicBus, noiseBuf });
  else startFairMusic();
}
addEventListener('keydown', init);
addEventListener('pointerdown', init);
addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) ac.suspend();
  else ac.resume();
});

export function setMuted(on) {
  muted = on;
  if (master) master.gain.setTargetAtTime(on ? 0 : VOLUME, ac.currentTime, 0.05);
}

// ---------- building blocks ----------
/** One note: an oscillator with a quick attack and a decay; freq may glide to freq2. */
function tone({ type = 'triangle', freq, freq2 = freq, at = 0, len = 0.12, vol = 0.15, out = sfx }) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freq2 !== freq) o.frequency.exponentialRampToValueAtTime(freq2, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

/** A burst of filtered noise. */
function noise({ at = 0, len = 0.15, vol = 0.2, freq = 1000, freq2 = freq, q = 1, type = 'bandpass', out = sfx }) {
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (freq2 !== freq) f.frequency.exponentialRampToValueAtTime(freq2, t + len);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + len + 0.02);
}

function makeBoostLoop() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 900;
  f.Q.value = 0.9;
  const g = ac.createGain();
  g.gain.value = 0;
  src.connect(f);
  f.connect(g);
  g.connect(sfx);
  src.start();
  return { gain: g, filter: f };
}

// ---------- game ----------
/**
 * After each sim step of a real match. players = the snakes people control; cam = the camera (for how near a death
 * is); time = the world clock.
 */
export function soundEvents(events, players, cam, time) {
  if (!ac) return;
  for (const e of events) {
    const mine = players.includes(e.snake);
    if (e.type === 'eat' && mine) eatPop(e.value, time);
    if (e.type !== 'death') continue;
    if (mine) crash();
    else {
      const d = Math.hypot(e.x - cam.x, e.y - cam.y);
      if (d < HEAR) crunch(1 - d / HEAR);
    }
    if (e.killer && players.includes(e.killer)) chime();
  }
}

function eatPop(value, time) {
  combo = time - lastEat < COMBO_GAP ? Math.min(combo + 1, SCALE.length - 1) : 0;
  lastEat = time;
  const f = 520 * 2 ** (SCALE[combo] / 12);
  tone({ type: HORROR ? 'sine' : 'triangle', freq: f, freq2: f * 1.5, len: 0.08, vol: 0.09 });
  if (value > 1) tone({ type: 'sine', freq: 240, freq2: 120, at: 0.02, len: 0.14, vol: 0.16 });
}

function crunch(near) {
  noise({ len: 0.16, vol: 0.25 * near, freq: 1400, freq2: 400, q: 1.2 });
  tone({ type: 'sine', freq: 140, freq2: 50, len: 0.18, vol: 0.2 * near });
}

function crash() {
  noise({ len: 0.6, vol: 0.45, freq: 2000, freq2: 120, q: 0.7, type: 'lowpass' });
  tone({ type: 'sawtooth', freq: 320, freq2: 55, len: 0.55, vol: 0.12 });
  tone({ type: 'sine', freq: 90, freq2: 35, len: 0.5, vol: 0.3 });
}

function chime() {
  [784, 988, 1319].forEach((f, i) => tone({ type: 'sine', freq: f, at: i * 0.06, len: 0.3, vol: 0.12 }));
}

/**
 * Every frame: the boost whoosh while a player boosts; the music goes quiet in a pause. Horror: danger (0..1, or
 * null outside a match) drives the heartbeat, flash (the lightning, 0..1) brings thunder.
 */
export function soundFrame({ boosting, paused, danger, flash }) {
  if (!ac) return;
  boost.gain.gain.setTargetAtTime(boosting ? 0.1 : 0, ac.currentTime, 0.06);
  const music = ac.currentTime < hushUntil ? 0.04 : paused ? 0.2 : 0.55;
  musicBus.gain.setTargetAtTime(music, ac.currentTime, ac.currentTime < hushUntil ? 0.05 : 0.4);
  if (haunt) haunt(danger ?? 0, danger !== null && !paused, flash);
}

/** A tick for each of the last seconds of a solo match. */
export function tick(last) {
  if (!ac) return;
  tone({ type: 'square', freq: last ? 1320 : 990, len: 0.05, vol: 0.05 });
}

/** outcome = 'won' | 'lost' | 'survived' | 'party'. */
export function matchEnd(outcome) {
  if (!ac || (HORROR && outcome === 'lost')) return; // horror's loss is the jump scare's sound
  const phrases = {
    won: [523, 659, 784, 1047],
    party: [523, 659, 784, 1047],
    survived: [523, 659, 784],
    lost: [392, 330, 262],
  };
  const notes = phrases[outcome];
  notes.forEach((f, i) => tone({ type: outcome === 'lost' ? 'sawtooth' : 'triangle', freq: f, at: i * 0.13, len: i === notes.length - 1 ? 0.5 : 0.16, vol: outcome === 'lost' ? 0.07 : 0.12 }));
}

/** Horror's jump scare (scare.js): part = 'swell' | 'hit' | 'sting'. The music hushes for it. */
export function scare(part) {
  if (!ac) return;
  if (part === 'swell') hushUntil = ac.currentTime + HUSH;
  ScareSound[part]({ ac, out: sfx, noiseBuf });
}

export function click() {
  if (!ac) return;
  tone({ type: 'square', freq: 880, freq2: 660, len: 0.04, vol: 0.05 });
}

// ---------- the fair tune (classic) ----------
const BPM = 112;
const STEP = 60 / BPM / 2; // eighth notes
const D = 146.83; // the home note (Sa)
// the reed's phrase, 32 eighths: scale steps of D major (0 = Sa), null = rest
const MELODY = [7, null, 9, 7, 4, null, 2, 4, 7, null, 9, 11, 12, null, 11, 9, 7, null, 9, 7, 4, 2, 0, null, 2, 4, 2, 0, -1, 0, null, null];
const DHA = new Set([0, 6, 8, 11]); // low dholak strokes, in 16
const NA = new Set([2, 4, 10, 12, 14]); // high strokes
const semis = (step) => {
  const major = [0, 2, 4, 5, 7, 9, 11];
  const o = Math.floor(step / 7);
  return major[((step % 7) + 7) % 7] + 12 * o;
};

function startFairMusic() {
  // drone: Sa and Pa, soft
  for (const [f, v] of [[D / 2, 0.05], [D * 0.75, 0.03], [D, 0.025]]) {
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const g = ac.createGain();
    g.gain.value = v;
    o.connect(g);
    g.connect(musicBus);
    o.start();
  }
  // the reed: a sawtooth through a low-pass with vibrato
  const reedFilter = ac.createBiquadFilter();
  reedFilter.type = 'lowpass';
  reedFilter.frequency.value = 1900;
  reedFilter.Q.value = 2;
  reedFilter.connect(musicBus);
  let step = 0;
  let next = ac.currentTime + 0.1;
  setInterval(() => {
    while (next < ac.currentTime + 0.15) {
      const s16 = step % 16;
      if (DHA.has(s16)) tone({ type: 'sine', freq: 110, freq2: 55, at: next - ac.currentTime, len: 0.2, vol: 0.22, out: musicBus });
      if (NA.has(s16)) noise({ at: next - ac.currentTime, len: 0.05, vol: 0.12, freq: 2600, q: 1.5, out: musicBus });
      if (s16 % 2 === 1) noise({ at: next - ac.currentTime, len: 0.025, vol: 0.04, freq: 5000, q: 2, out: musicBus });
      const m = MELODY[step % MELODY.length];
      if (m !== null) reed(reedFilter, next, D * 2 * 2 ** (semis(m) / 12), STEP * (MELODY[(step + 1) % MELODY.length] === null ? 1.9 : 0.95));
      step++;
      next += STEP;
    }
  }, 30);
}

function reed(out, t, freq, len) {
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq * 0.985, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.04); // a little scoop up into the note
  const vib = ac.createOscillator();
  vib.frequency.value = 5.5;
  const depth = ac.createGain();
  depth.gain.value = freq * 0.008;
  vib.connect(depth);
  depth.connect(o.frequency);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.035, t + 0.03);
  g.gain.setValueAtTime(0.035, t + len * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g);
  g.connect(out);
  o.start(t);
  vib.start(t);
  o.stop(t + len + 0.02);
  vib.stop(t + len + 0.02);
}
