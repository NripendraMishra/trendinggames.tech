// The match's own signals: 3-2-1-GO, the last seconds, sudden death, the player's wrecks, and the end.
const LAST_SECONDS = 10;

export function createMatchSounds({ channels: { cues } }, { tone, noise }, match, player) {
  let lastSecond = null; // the one that beeped last

  const run = (notes, gap, { wave = 'triangle', time = 0.3, volume = 0.4 } = {}) =>
    notes.forEach((from, i) => tone(cues, { wave, from, time, volume, after: i * gap }));

  const beep = (from, time) => {
    tone(cues, { wave: 'square', from, time, volume: 0.18 });
    tone(cues, { from, time: time * 1.5, volume: 0.45 });
  };

  const phases = {
    running() { // GO!
      beep(880, 0.45);
      noise(cues, { filter: 'bandpass', from: 600, to: 3500, time: 0.5, volume: 0.35 });
    },
    sudden: () => [0, 0.3, 0.6].forEach((after) => tone(cues, { wave: 'sawtooth', from: 440, to: 880, time: 0.28, volume: 0.24, after })),
    over() {
      if (match.winner === player) {
        run([523, 659, 784, 1047, 784, 1047], 0.13, { time: 0.45, volume: 0.45 });
        for (const from of [523, 659, 784, 1047]) tone(cues, { wave: 'triangle', from, time: 1.6, volume: 0.25, after: 0.85 });
      } else {
        run([440, 415, 392, 330], 0.24, { time: 0.5, volume: 0.42 });
        tone(cues, { wave: 'triangle', from: 165, time: 1.4, volume: 0.4, after: 0.96 });
      }
    },
  };

  function countSeconds() {
    const isLast = match.phase === 'running' && match.time <= LAST_SECONDS;
    const second = match.phase === 'countdown' || isLast ? Math.ceil(match.time) : null;
    if (second === lastSecond) return;
    lastSecond = second;
    if (second) beep(match.phase === 'countdown' ? 440 : 660, match.phase === 'countdown' ? 0.16 : 0.07);
  }

  return {
    /** After every simulation step. */
    notice(events) {
      for (const event of events) {
        if (event.type === 'phase') phases[event.phase]?.();
        if (event.type === 'wrecked' && event.isPoint && event.by === player) run([784, 988, 1319], 0.08, { time: 0.4, volume: 0.45 });
      }
      countSeconds();
    },
  };
}
