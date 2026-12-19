// The round's music, made note by note: a sunny, bouncing tune. A round is long, so its parts take turns, and the
// last half minute is faster and has everything at once.
const SPEED = { normal: 112, rush: 134 }; // beats a minute
const AHEAD = 0.25; // seconds planned in advance, so that a slow frame makes no gap
const STEPS = 16; // in a bar

const note = (steps) => 110 * 2 ** (steps / 12); // steps up from A
// one bar each: D, C, G, D, then D, C, G, A; bass root and the chord's notes
const D = { root: 5, chord: [5, 9, 12] };
const C = { root: 3, chord: [3, 7, 10] };
const G = { root: -2, chord: [2, 5, 10] };
const A = { root: 0, chord: [4, 7, 12] };
const BARS = [D, C, G, D, D, C, G, A];
const BASS = [0, null, null, 12, null, null, 0, null, null, 7, null, null, 10, null, 12, null]; // steps over the root
const STABS = [4, 7, 12, 15]; // the chord, off the beat
// two tunes of four bars each, in steps from A; null = silence
const TUNES = {
  first: [
    [17, null, 21, null, 24, null, null, 21, null, null, 19, null, 17, null, null, null],
    [15, null, 19, null, 22, null, null, 19, null, null, 17, null, 15, null, null, null],
    [14, null, 17, null, 22, null, null, 24, null, null, 22, null, 19, null, 17, null],
    [21, null, null, 19, null, null, 17, null, null, null, null, null, null, null, 14, 15],
  ],
  second: [
    [29, null, null, 26, null, null, 24, null, 26, null, null, null, 21, null, 24, null],
    [27, null, null, 24, null, null, 22, null, 24, null, null, null, 19, null, 22, null],
    [26, null, null, 22, null, null, 19, null, 22, null, 24, null, 26, null, null, null],
    [28, null, null, 24, null, null, 21, null, 24, null, 19, null, 16, null, null, null],
  ],
};
const PARTS = [ // four bars each
  { hasStabs: false, tune: null }, { hasStabs: true, tune: 'first' }, { hasStabs: true, tune: 'first' }, { hasStabs: true, tune: null },
  { hasStabs: true, tune: 'second' }, { hasStabs: false, tune: 'first' }, { hasStabs: true, tune: 'second' }, { hasStabs: true, tune: null },
];

export function createMusic({ context, channels }, { tone, noise }) {
  const out = context.createGain();
  out.connect(channels.music);
  let step = 0;
  let nextAt = 0;
  let isPlaying = false;

  function drums(i, at, isRush) {
    if ([0, 6, 8].includes(i) || (isRush && i % 4 === 0)) tone(out, { from: 140, to: 44, time: 0.2, volume: 1, at });
    if (i % 8 === 4) { // a clap
      for (const late of [0, 0.012, 0.024]) noise(out, { filter: 'bandpass', from: 1500, to: 1100, time: 0.1, volume: 0.5, at: at + late });
    }
    const isOpen = i % 4 === 2;
    if (i % 2 === 0 || isRush) noise(out, { filter: 'highpass', from: 8000, time: isOpen ? 0.08 : 0.03, volume: isOpen ? 0.24 : 0.13, at });
    if (i % 16 === 11) tone(out, { wave: 'triangle', from: 620, to: 480, time: 0.06, volume: 0.3, at }); // a wood block
  }

  function sing(pitch, at) { // a plucked, marimba-like voice
    tone(out, { wave: 'triangle', from: pitch, time: 0.26, volume: 0.45, at });
    tone(out, { from: pitch * 4, time: 0.06, volume: 0.1, at });
  }

  function melody(i, bar, at, isRush) {
    const { root, chord } = BARS[bar % BARS.length];
    const length = 60 / (isRush ? SPEED.rush : SPEED.normal) / 4;
    const part = isRush ? { hasStabs: true, tune: bar % 8 < 4 ? 'first' : 'second' } : PARTS[Math.floor(bar / 4) % PARTS.length];
    if (BASS[i] !== null) {
      const pitch = note(root + BASS[i] - 12);
      tone(out, { wave: 'sawtooth', from: pitch, time: length * 1.5, volume: 0.17, at });
      tone(out, { from: pitch, time: length * 2, volume: 0.6, at });
    }
    if (part.hasStabs && STABS.includes(i)) for (const step of chord) tone(out, { wave: 'square', from: note(step + 12), time: 0.09, volume: 0.06, at });
    const high = part.tune && TUNES[part.tune][bar % 4][i];
    if (typeof high !== 'number') return;
    sing(note(high + 12), at);
    if (isRush) sing(note(high + 24), at);
  }

  return {
    start() {
      isPlaying = true;
      step = 0;
      nextAt = context.currentTime + 0.05;
      out.gain.cancelScheduledValues(context.currentTime);
      out.gain.setValueAtTime(1, context.currentTime);
    },
    stop() {
      isPlaying = false;
      out.gain.setTargetAtTime(0, context.currentTime, 0.12);
    },
    /** isRush: the last half minute. */
    step(isRush, ahead = AHEAD) {
      if (!isPlaying) return;
      const now = context.currentTime;
      if (nextAt < now - 0.2) nextAt = now; // the page was asleep: no catching up
      while (nextAt < now + ahead) {
        const i = step % STEPS;
        drums(i, nextAt, isRush);
        melody(i, Math.floor(step / STEPS), nextAt, isRush);
        nextAt += 60 / (isRush ? SPEED.rush : SPEED.normal) / 4;
        step++;
      }
    },
  };
}
