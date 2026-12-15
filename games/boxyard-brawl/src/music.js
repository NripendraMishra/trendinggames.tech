// The match's music: a bouncy beat made note by note. It plays faster and fuller in the last half minute.
const SPEED = { normal: 124, rush: 146 }; // beats a minute
const AHEAD = 0.25; // seconds planned in advance, so that a slow frame makes no gap
const STEPS = 16; // in a bar

const note = (steps) => 110 * 2 ** (steps / 12); // steps up from A
// one bar each: A minor, F, C, G; bass root and the chord's notes
const BARS = [{ root: 0, chord: [0, 3, 7] }, { root: -4, chord: [-4, 0, 3] }, { root: 3, chord: [3, 7, 10] }, { root: -2, chord: [-2, 2, 5] }];
const BASS = [0, null, null, 0, null, null, 12, null, 0, null, 0, null, null, 12, null, 7]; // steps over the root
const STABS = [2, 6, 10, 14, 15]; // the chord, off the beat
// the tune over eight bars, in steps from A two octaves up; null = silence
const TUNE = [
  [12, null, null, 15, null, null, 19, null, 17, null, 15, null, 12, null, null, null],
  [12, null, null, 15, null, null, 12, null, 8, null, 12, null, 15, null, null, null],
  [19, null, null, 22, null, null, 24, null, 22, null, 19, null, 15, null, 19, null],
  [17, null, null, 14, null, null, 17, null, 22, null, 19, 17, 14, null, null, null],
];

export function createMusic({ context, channels }, { tone, noise }) {
  const out = context.createGain();
  out.connect(channels.music);
  let step = 0;
  let nextAt = 0;
  let isPlaying = false;

  function drums(i, at, isFull, isRush) {
    if (i % 4 === 0) tone(out, { from: 150, to: 42, time: 0.2, volume: 1, at });
    if (i % 8 === 4) {
      noise(out, { filter: 'bandpass', from: 1900, to: 1200, time: 0.16, volume: 0.75, at });
      tone(out, { wave: 'triangle', from: 230, to: 150, time: 0.1, volume: 0.4, at });
    }
    if (i % 2 === 0 || isRush) noise(out, { filter: 'highpass', from: 7500, time: i % 4 === 2 ? 0.09 : 0.035, volume: i % 4 === 2 ? 0.28 : 0.16, at });
    if (!isFull && i >= 12) noise(out, { filter: 'bandpass', from: 900 + i * 90, time: 0.07, volume: 0.35, at }); // a roll up to GO
  }

  function melody(i, bar, at, isRush) {
    const { root, chord } = BARS[bar % BARS.length];
    const length = 60 / (isRush ? SPEED.rush : SPEED.normal) / 4;
    if (BASS[i] !== null) {
      const pitch = note(root + BASS[i] - 12);
      tone(out, { wave: 'square', from: pitch, time: length * 1.7, volume: 0.3, at });
      tone(out, { wave: 'sine', from: pitch, time: length * 2, volume: 0.6, at });
    }
    if (STABS.includes(i)) for (const step of chord) tone(out, { wave: 'sawtooth', from: note(step + 12), time: 0.11, volume: 0.085, at });
    const hasTune = isRush || bar % 8 >= 4; // four bars of beat, four of tune
    const high = TUNE[bar % TUNE.length][i];
    if (!hasTune || high === null) return;
    tone(out, { wave: 'triangle', from: note(high + 12), time: 0.24, volume: 0.42, at });
    tone(out, { wave: 'square', from: note(high + 12), time: 0.13, volume: 0.07, at });
    if (isRush) tone(out, { wave: 'triangle', from: note(high + 24), time: 0.12, volume: 0.14, at });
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
    /** isFull: the whole band, not only the drums. isRush: the last half minute. */
    step({ isFull, isRush }, ahead = AHEAD) {
      if (!isPlaying) return;
      const now = context.currentTime;
      if (nextAt < now - 0.2) nextAt = now; // the page was asleep: no catching up
      while (nextAt < now + ahead) {
        const i = step % STEPS;
        drums(i, nextAt, isFull, isRush);
        if (isFull) melody(i, Math.floor(step / STEPS), nextAt, isRush);
        nextAt += 60 / (isRush ? SPEED.rush : SPEED.normal) / 4;
        step++;
      }
    },
  };
}
