// The five ghost bowlers. They bowl one over each in turn (overs 1-5), then come round again, faster and with
// stronger tricks (overs 6-10). The 4-over itch.io match meets the first four. Plain data, no DOM.

export const BOWLERS = [
  { id: 'pyaasa', name: 'Pyaasa', title: 'the Thirsty One', trick: 'swing', look: { robe: '#c9cdc4', eyes: '#ff3b2a', height: 1.0 } },
  { id: 'chhaaya', name: 'Chhaaya', title: 'the Shadow', trick: 'vanish', look: { robe: '#7d8590', eyes: '#9fd7ff', height: 1.08 } },
  { id: 'thehra', name: 'Thehra', title: 'the Stopped One', trick: 'stall', look: { robe: '#b8ab8e', eyes: '#ffd23f', height: 0.94 } },
  { id: 'judwa', name: 'Judwa', title: 'the Twin', trick: 'twin', look: { robe: '#d8d2e6', eyes: '#c070ff', height: 1.0 } },
  { id: 'mitti', name: 'Mitti', title: 'of the Clay Hands', trick: 'hands', look: { robe: '#8f6e52', eyes: '#ff7a1a', height: 1.12 } },
];

/** Who bowls this over (0-based), how hard his trick is, and his pace in m/s (before the random part). */
export function bowlingFor(over) {
  const bowler = BOWLERS[over % BOWLERS.length];
  const isSecondSpell = over >= BOWLERS.length;
  return { bowler, power: isSecondSpell ? 1.45 : 1, pace: 19.5 + over * 0.55 };
}
