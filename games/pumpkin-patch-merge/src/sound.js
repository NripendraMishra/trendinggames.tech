// All sounds are made with WebAudio at run time (no audio files). A quiet meadow plays under everything: a soft
// wind and a bird now and then (main.js calls ambience(dt) every frame). One-shots: picking a plant up and setting
// it down on the soil, merge pops whose pitch climbs with the tier and with quick merges in a row (combo), a small
// fanfare for a prize pumpkin, weeds being pulled, the burlap seed bag, seeds landing, a sell whoosh and a coin
// "ching" when the plant reaches its card, a bell when an order is filled, a warning tick before a seed falls on a
// nearly full patch, star chimes, coin ticks, win / lose phrases, button clicks and the farm's collect / buy.
// Browsers only allow audio after a user gesture, so the audio context is made on the first key press or tap.
// Everything runs through a low-pass and a gentle limiter so nothing is harsh.

import { HORROR } from './theme.js';
import * as NightSound from './horror-sound.js';

let ac = null;
let master = null; // mute
let bus = null; // all sounds
let noiseBuf = null;
let muted = false;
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
  const tame = ac.createBiquadFilter();
  tame.type = 'lowpass';
  tame.frequency.value = 8000;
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
  if (HORROR) return NightSound.start({ ac, master, bus, noiseBuf });
  startWind();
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

// ---------- building blocks ----------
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

/** A soft bell: a sine with a quieter, slightly sharp octave and a high partial. */
function bell(f, gain, when = 0, dur = 0.6) {
  tone('sine', f, f, dur, gain, when, 0.003);
  tone('sine', f * 2.01, f * 2.01, dur * 0.6, gain * 0.3, when, 0.003);
  tone('sine', f * 3.98, f * 3.98, dur * 0.3, gain * 0.1, when, 0.003);
}

/** A dull knock of soil: low thump plus a puff of dirt. */
function thud(gain, when = 0, f = 150) {
  tone('sine', f, f * 0.65, 0.12, gain, when, 0.004);
  noise(0.07, 'lowpass', 700, 0.7, gain * 0.5, when);
}

const semi = (f, n) => f * 2 ** (n / 12);
// G major pentatonic, so merges in a row always sound right together
const PENTA = [392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77, 1174.66, 1318.51, 1567.98, 1760];

// ---------- the meadow: wind, and a bird now and then ----------
let wind = null;
function startWind() {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  f.Q.value = 0.5;
  const g = ac.createGain();
  g.gain.value = 0.045;
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start();
  wind = { f, g };
}

let birdIn = 3;
let gust = 0;
/** Called every frame: the wind swells slowly, a bird sings every few seconds. */
export function ambience(dt) {
  if (HORROR) return;
  if (!ac || ac.state !== 'running') return;
  gust += dt;
  const t = ac.currentTime;
  const s = 0.5 + 0.5 * Math.sin(gust * 0.23) * Math.sin(gust * 0.071 + 1);
  wind.g.gain.setTargetAtTime(0.03 + s * 0.05, t, 0.5);
  wind.f.frequency.setTargetAtTime(320 + s * 260, t, 0.5);
  birdIn -= dt;
  if (birdIn <= 0) {
    birdIn = 5 + Math.random() * 9;
    bird();
  }
}

/** A short bird phrase: two to four quick whistles that slide. */
function bird() {
  const base = 2600 + Math.random() * 1400;
  const n = 2 + Math.floor(Math.random() * 3);
  const g = 0.012 + Math.random() * 0.01;
  for (let i = 0; i < n; i++) {
    const w = i * (0.09 + Math.random() * 0.05);
    const up = Math.random() < 0.5;
    const f0 = base * (0.9 + Math.random() * 0.25);
    tone('sine', up ? f0 * 0.8 : f0 * 1.15, up ? f0 * 1.15 : f0 * 0.8, 0.07, g, w, 0.008);
  }
}

// ---------- one-shots ----------
let lastTick = 0;
export const sfx = {
  /** A plant is lifted out of the soil: a little leafy pluck. */
  grab(tier = 1) {
    if (!ac) return;
    if (HORROR) return NightSound.grab(tier);
    noise(0.05, 'bandpass', 2600, 1.5, 0.09);
    tone('sine', semi(500, tier * 2), semi(640, tier * 2), 0.06, 0.12);
  },
  /** Set down on the soil (a move, or back where it came from). */
  place() {
    if (!ac) return;
    if (HORROR) return NightSound.place();
    thud(0.22);
  },
  /** Two plants trade places. */
  swap() {
    if (!ac) return;
    if (HORROR) return NightSound.swap();
    thud(0.2);
    thud(0.14, 0.07, 190);
  },
  /** Two plants grow into the next one: a bubbly pop, higher for a higher tier and for merges in a row. */
  merge(tier, combo = 0) {
    if (!ac) return;
    if (HORROR) return NightSound.merge(tier, combo);
    const f = PENTA[Math.min(PENTA.length - 1, tier - 2 + Math.min(combo, 5))];
    tone('sine', f * 0.5, f, 0.09, 0.3, 0, 0.003);
    tone('triangle', f, f * 1.02, 0.28, 0.14, 0.05, 0.004);
    noise(0.05, 'bandpass', 1800, 1.2, 0.12);
    if (tier >= 5) bell(f * 2, 0.06, 0.08, 0.5);
  },
  /** A prize pumpkin: a short bright fanfare on top of the merge pop. */
  prize() {
    if (!ac) return;
    if (HORROR) return NightSound.prize();
    [0, 4, 7, 12].forEach((n, i) => bell(semi(784, n), 0.1, 0.12 + i * 0.08, 0.7));
    tone('triangle', 196, 196, 0.9, 0.08, 0.12, 0.02);
    tone('triangle', 293.66, 293.66, 0.9, 0.06, 0.12, 0.02);
  },
  /** Two weeds pulled out: a tearing rip and dirt falling. */
  weeds() {
    if (!ac) return;
    if (HORROR) return NightSound.weeds();
    noise(0.22, 'bandpass', 3200, 2, 0.16, 0, 700);
    noise(0.16, 'lowpass', 600, 0.7, 0.12, 0.12);
    tone('sine', 120, 80, 0.12, 0.12, 0.14);
  },
  /** The burlap bag is squeezed: a soft thump and a rustle of seeds. rain = it dropped by itself (quieter). */
  bag(rain = false) {
    if (!ac) return;
    if (HORROR) return NightSound.bag(rain);
    const k = rain ? 0.6 : 1;
    tone('sine', 140, 90, 0.1, 0.2 * k);
    noise(0.12, 'bandpass', 1600, 0.9, 0.12 * k);
  },
  /** A seed lands in its cell: a tiny tick on the soil. */
  land() {
    if (!ac) return;
    if (HORROR) return NightSound.land();
    tone('triangle', 900 + Math.random() * 200, 600, 0.04, 0.08);
    noise(0.05, 'lowpass', 1200, 0.6, 0.06);
  },
  /** A plant is thrown at its order card: an airy whoosh. */
  sell() {
    if (!ac) return;
    if (HORROR) return NightSound.sell();
    noise(0.3, 'bandpass', 500, 1.3, 0.12, 0, 3000);
  },
  /** It reaches the card and pays: a coin "ching". */
  coin(n = 0) {
    if (!ac) return;
    if (HORROR) return NightSound.coin(n);
    const f = semi(1975.5, Math.min(n, 4));
    tone('square', f, f, 0.05, 0.035, 0, 0.002);
    bell(f * 1.5, 0.1, 0.04, 0.35);
  },
  /** An order card is filled: a warm two-note bell. */
  order() {
    if (!ac) return;
    if (HORROR) return NightSound.order();
    bell(783.99, 0.14, 0.05, 0.6);
    bell(1174.66, 0.12, 0.17, 0.8);
  },
  /** A seed is about to fall on a nearly full patch: a dry wooden tick. */
  warn() {
    if (!ac) return;
    if (HORROR) return NightSound.warn();
    tone('triangle', 1250, 1100, 0.04, 0.12, 0, 0.002);
    noise(0.025, 'highpass', 3000, 0.7, 0.05);
  },
  /** The bag can't drop: the patch is full. */
  noRoom() {
    if (!ac) return;
    if (HORROR) return NightSound.noRoom();
    tone('triangle', 180, 150, 0.12, 0.2);
    tone('triangle', 150, 120, 0.16, 0.2, 0.12);
  },
  /** Star i (0, 1, 2) appears on the result card. */
  star(i) {
    if (!ac) return;
    if (HORROR) return NightSound.star(i);
    const f = PENTA[4 + i * 2];
    bell(f, 0.2, 0, 0.6);
  },
  /** The coins count up on the result card (rate-limited). */
  tick() {
    if (!ac || ac.currentTime - lastTick < 0.05) return;
    lastTick = ac.currentTime;
    if (HORROR) return NightSound.tick();
    tone('square', 2400 + Math.random() * 200, 2400, 0.025, 0.02, 0, 0.002);
  },
  newBest() {
    if (!ac) return;
    if (HORROR) return NightSound.newBest();
    [1567.98, 1975.5, 2349.3].forEach((f, i) => bell(f, 0.07, i * 0.07, 0.45));
  },
  /** Harvest done: a happy little run on bells and a chord under it. */
  win() {
    if (!ac) return;
    if (HORROR) return NightSound.win();
    [0, 2, 4, 5, 7].forEach((n, i) => bell(PENTA[n + 2], 0.12, i * 0.08, 0.55));
    [196, 246.94, 293.66].forEach((f) => tone('triangle', f, f, 1.2, 0.07, 0.35, 0.03));
  },
  /** The patch overflowed: a heavy thud and a falling phrase. */
  lose() {
    if (!ac) return;
    if (HORROR) return NightSound.lose();
    thud(0.4, 0, 110);
    [392, 349.23, 293.66].forEach((f, i) => tone('triangle', f, f * 0.98, 0.4, 0.22, 0.25 + i * 0.18));
    tone('sine', 110, 78, 0.7, 0.16, 0.6);
  },
  click() {
    if (!ac) return;
    if (HORROR) return NightSound.click();
    tone('sine', 820, 640, 0.07, 0.35);
    noise(0.02, 'highpass', 3000, 0.7, 0.07);
  },
  /** A button that does nothing (a locked level, a decoration too dear). */
  nope() {
    if (!ac) return;
    if (HORROR) return NightSound.nope();
    tone('triangle', 240, 200, 0.08, 0.18);
  },
  /** Farm coins collected: a short shower of coins. */
  collect(n = 1) {
    if (!ac) return;
    if (HORROR) return NightSound.collect(n);
    const k = Math.min(8, 3 + Math.floor(Math.log2(1 + n)));
    for (let i = 0; i < k; i++) {
      const f = 1800 + Math.random() * 900;
      tone('square', f, f, 0.04, 0.025, i * 0.055, 0.002);
      bell(f * 1.25, 0.05, i * 0.055 + 0.01, 0.25);
    }
  },
  /** A decoration bought: a register "ka-ching" and a pop as it grows in. */
  buy() {
    if (!ac) return;
    if (HORROR) return NightSound.buy();
    noise(0.06, 'bandpass', 2500, 2, 0.1);
    bell(1567.98, 0.12, 0.05, 0.5);
    bell(2093, 0.1, 0.12, 0.6);
    tone('sine', 300, 600, 0.1, 0.2, 0.2, 0.003);
  },
};
