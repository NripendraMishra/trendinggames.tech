// The graveyard's sound (horror's answer to the fair tune): wind that rises and falls, a low uneasy drone,
// whispers that come and go from either side, a far-off bell, thunder after each lightning flash, and a heartbeat
// during a match that beats faster and louder as danger comes near. All made with WebAudio at run time.

const WIND = 0.16;
const DRONE = 0.03;
const WHISPER_GAP = [7, 16]; // seconds between whispers
const BELL_GAP = [30, 55];
const HEART_REST = 58; // beats per minute with no danger
const HEART_FAST = 150; // at full danger
const THUNDER_DELAY = [0.35, 1.1]; // seconds from flash to rumble: a storm not far off
const THUNDER_REST = 3; // seconds: a strike's second flash brings no second rumble

const between = ([a, b]) => a + Math.random() * (b - a);

/** Starts the ambience on out. kit = { ac, out, noiseBuf }. Returns frame(), called every frame. */
export function startHaunt({ ac, out, noiseBuf }) {
  startWind(ac, out, noiseBuf);
  startDrone(ac, out);
  let nextWhisper = ac.currentTime + between([3, 6]);
  let nextBell = ac.currentTime + between([8, 14]);
  let nextBeat = 0;
  let lastFlash = 0;
  let lastThunder = -THUNDER_REST;
  let heart = { danger: 0, on: false };
  setInterval(() => {
    const now = ac.currentTime;
    if (now > nextWhisper) {
      whisper(ac, out, noiseBuf, now);
      nextWhisper = now + between(WHISPER_GAP);
    }
    if (now > nextBell) {
      bell(ac, out, now);
      nextBell = now + between(BELL_GAP);
    }
    if (!heart.on) nextBeat = Math.max(nextBeat, now);
    else if (now + 0.05 > nextBeat) {
      const t = Math.max(now, nextBeat);
      heartbeat(ac, out, t, 0.35 + 0.65 * heart.danger);
      nextBeat = t + 60 / (HEART_REST + (HEART_FAST - HEART_REST) * heart.danger);
    }
  }, 40);

  /** danger 0..1 (heard only while heartOn: a match in play); flash = the lightning's brightness now. */
  return function frame(danger, heartOn, flash) {
    heart = { danger, on: heartOn };
    if (flash > 0.5 && lastFlash <= 0.5 && ac.currentTime - lastThunder > THUNDER_REST) {
      lastThunder = ac.currentTime;
      thunder(ac, out, noiseBuf, ac.currentTime + between(THUNDER_DELAY));
    }
    lastFlash = flash;
  };
}

function startWind(ac, out, noiseBuf) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.Q.value = 3;
  const gain = ac.createGain();
  gain.gain.value = WIND;
  // two slow wobbles: the gusts' pitch and their strength
  const pitch = lfo(ac, 0.07, 260);
  pitch.connect(filter.frequency);
  const strength = lfo(ac, 0.045, WIND * 0.6);
  strength.connect(gain.gain);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start();
}

/** Two low notes a little out of tune with each other beat slowly; a thin high tone hangs above them. */
function startDrone(ac, out) {
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 600;
  filter.connect(out);
  for (const [freq, vol, type] of [[55, DRONE, 'sine'], [58.3, DRONE, 'sine'], [82.4, DRONE * 0.6, 'triangle'], [1244, DRONE * 0.12, 'sine']]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = vol;
    lfo(ac, 0.05 + Math.random() * 0.1, vol * 0.5).connect(g.gain);
    o.connect(g);
    g.connect(filter);
    o.start();
  }
}

/** A slow sine wobble of this depth, to connect to an AudioParam. */
function lfo(ac, rate, depth) {
  const o = ac.createOscillator();
  o.frequency.value = rate;
  const g = ac.createGain();
  g.gain.value = depth;
  o.connect(g);
  o.start();
  return g;
}

/** Breathy noise through two moving voice-like filters, syllable by syllable, from a random side. */
function whisper(ac, out, noiseBuf, t) {
  const len = 1 + Math.random() * 0.8;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const pan = ac.createStereoPanner();
  pan.pan.value = (Math.random() * 2 - 1) * 0.85;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  const loud = 0.25 + Math.random() * 0.15;
  const syllables = 5 + Math.floor(Math.random() * 4);
  const formants = [ac.createBiquadFilter(), ac.createBiquadFilter()];
  for (let i = 0; i < syllables; i++) {
    const at = t + (i / syllables) * len;
    gain.gain.exponentialRampToValueAtTime(loud * (0.5 + Math.random() * 0.5), at + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.02, at + (len / syllables) * 0.9);
    formants[0].frequency.setValueAtTime(600 + Math.random() * 600, at);
    formants[1].frequency.setValueAtTime(1600 + Math.random() * 1200, at);
  }
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.1);
  for (const f of formants) {
    f.type = 'bandpass';
    f.Q.value = 9;
    src.connect(f);
    f.connect(gain);
  }
  gain.connect(pan);
  pan.connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + len + 0.2);
}

/** A cracked church bell far away: out-of-tune partials ringing down slowly. */
function bell(ac, out, t) {
  const base = 174;
  for (const [ratio, vol, len] of [[1, 0.05, 6], [2.0, 0.025, 4], [2.76, 0.03, 3.5], [5.4, 0.012, 2]]) {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = base * ratio;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}

/** Lub-dub: two low thumps. */
function heartbeat(ac, out, t, loud) {
  for (const [at, vol] of [[0, 0.5], [0.2, 0.35]]) {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(62, t + at);
    o.frequency.exponentialRampToValueAtTime(34, t + at + 0.14);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(vol * loud, t + at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.16);
    o.connect(g);
    g.connect(out);
    o.start(t + at);
    o.stop(t + at + 0.2);
  }
}

/** A crack, then a long low rumble. */
function thunder(ac, out, noiseBuf, t) {
  for (const [type, freq, freq2, len, vol] of [['highpass', 1800, 900, 0.25, 0.25], ['lowpass', 380, 60, 3.2, 0.7]]) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(freq2, t + len);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + len + 0.05);
  }
}
