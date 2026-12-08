// The cremation ground's sound: wind and a low drone that never stop, the pyres crackling, a crow or a far-off
// dog now and then, a heartbeat when the chase is on a knife edge, and each ghost's own voice as he runs in.
// Plays through sound.js (same volume and mute).
import { audioOut, noiseBuffer, now, tone, noise } from './sound.js';

const HEART_GAP = 0.85; // seconds between beats
let isStarted = false;
let crackleIn = 0;
let callIn = 9;
let heartIn = 0;

/** Starts the loops (wind, drone) once the audio is running. Safe to call every frame. */
export function startAmbience() {
  const out = audioOut();
  if (isStarted || !out) return;
  isStarted = true;
  const { ac, master } = out;
  // wind: looping noise through a slowly wandering filter, rising and falling
  const wind = ac.createBufferSource();
  wind.buffer = noiseBuffer();
  wind.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 380;
  filter.Q.value = 0.7;
  const gain = ac.createGain();
  gain.gain.value = 0.07;
  wind.connect(filter).connect(gain).connect(master);
  wobble(ac, gain.gain, 0.07, 0.045);
  wobble(ac, filter.frequency, 0.05, 160);
  wind.start();
  // a low drone: two close notes beating against each other
  for (const freq of [55, 58.2]) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.035;
    o.connect(g).connect(master);
    o.start();
  }
}

/** A slow wave on an audio value (rate in Hz, depth in the value's units). */
function wobble(ac, param, rate, depth) {
  const lfo = ac.createOscillator();
  const amount = ac.createGain();
  lfo.frequency.value = rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
}

/** Every frame. isTense = the last wicket, or the last two overs with runs still needed. */
export function updateAmbience(dt, isTense) {
  const t = now();
  if (t === null) return;
  crackleIn -= dt;
  if (crackleIn <= 0) {
    // the pyres: small sharp cracks, never in a steady rhythm
    noise(t, 0.012 + Math.random() * 0.02, { vol: 0.04 + Math.random() * 0.1, freq: 2500 + Math.random() * 3000, type: 'highpass', pan: Math.random() * 1.6 - 0.8 });
    crackleIn = 0.04 + Math.random() * 0.3;
  }
  callIn -= dt;
  if (callIn <= 0) {
    if (Math.random() < 0.6) crow(t);
    else dog(t);
    callIn = 12 + Math.random() * 16;
  }
  heartIn -= dt;
  if (isTense && heartIn <= 0) {
    tone(58, t, 0.16, { vol: 0.5, slideTo: 40 });
    tone(52, t + 0.22, 0.2, { vol: 0.38, slideTo: 36 });
    heartIn = HEART_GAP;
  }
}

function crow(t) {
  const pan = Math.random() * 1.4 - 0.7;
  const count = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < count; i++) {
    const at = t + i * 0.38;
    tone(720, at, 0.2, { type: 'sawtooth', vol: 0.035, slideTo: 480 });
    noise(at, 0.2, { vol: 0.08, freq: 1300, q: 3, pan });
  }
}

/** A dog howling, far off. */
function dog(t) {
  tone(430, t, 0.9, { vol: 0.05, slideTo: 640, attack: 0.3 });
  tone(640, t + 0.9, 1.5, { vol: 0.05, slideTo: 380 });
}

// each ghost's voice as he runs in (bowlers.js ids)
const VOICES = {
  /** Pyaasa, the Thirsty One: a long rasping breath in, then out. */
  pyaasa(t) {
    noise(t, 0.8, { vol: 0.22, freq: 900, q: 0.8, type: 'lowpass', attack: 0.4 });
    noise(t + 0.9, 1.0, { vol: 0.18, freq: 650, q: 1.2, slideTo: 280, attack: 0.08 });
  },
  /** Chhaaya, the Shadow: a whisper you can't make out. */
  chhaaya(t) {
    whisper(t, 0);
  },
  /** Thehra, the Stopped One: one temple bell, struck once. */
  thehra(t) {
    tone(440, t, 2.6, { vol: 0.12 });
    tone(1108, t, 2.0, { vol: 0.05 });
    tone(1722, t, 1.4, { vol: 0.03 });
  },
  /** Judwa, the Twin: the same whisper from both sides, a moment apart. */
  judwa(t) {
    whisper(t, -0.8);
    whisper(t + 0.15, 0.8);
  },
  /** Mitti, of the Clay Hands: wet earth moving. */
  mitti(t) {
    for (let i = 0; i < 3; i++) noise(t + i * 0.28, 0.22, { vol: 0.35, freq: 420, q: 1.5, slideTo: 140, type: 'lowpass' });
    tone(90, t, 0.9, { vol: 0.18, slideTo: 55 });
  },
};

function whisper(t, pan) {
  for (let i = 0; i < 10; i++) {
    noise(t + i * 0.09 + Math.random() * 0.03, 0.07 + Math.random() * 0.05, { vol: 0.07, freq: 2200 + Math.random() * 2200, q: 5, pan });
  }
}

/** The bowler's voice as his run-up starts. */
export function ghostVoice(bowlerId) {
  const t = now();
  if (t === null) return;
  VOICES[bowlerId]?.(t + 0.2);
}
