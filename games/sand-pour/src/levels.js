// Levels. Each bottle is a string of colour letters (sim.js COLORS), bottom → top; '' is an empty bottle.
// Every colour appears exactly CAP (4) times. par = the fewest moves; `npm run check-levels` finds it with a
// full search and fails if a par here is wrong or a level cannot be solved.
// The curve: more colours means more moves, and one spare bottle instead of two makes a level a real puzzle,
// so the one-spare levels sit between bigger, easier ones as the hard steps.
export const LEVELS = [
  { name: 'First Pour', par: 3, bottles: ['RRYY', 'YYRR', ''] },
  { name: 'Two Tones', par: 4, bottles: ['YYRR', 'RYYR', ''] },
  { name: 'Primary Sand', par: 7, bottles: ['RYBY', 'BBRR', 'RYYB', '', ''] },
  { name: 'Tri-Colour', par: 10, bottles: ['YBBY', 'RBYR', 'RBRY', '', ''] },
  { name: 'Four Jars', par: 13, bottles: ['RRGB', 'YGBG', 'RGBY', 'YRBY', '', ''] },
  { name: 'Zig Zag', par: 5, bottles: ['RRYY', 'RYRY', ''] },
  { name: 'One Spare', par: 7, bottles: ['YRRB', 'YBBR', 'BRYY', ''] },
  { name: 'Garden Glass', par: 14, bottles: ['BRYG', 'BRYR', 'GRBY', 'YGBG', '', ''] },
  { name: 'Sunset Strata', par: 15, bottles: ['YOBR', 'YGGY', 'RYOR', 'BGBR', 'OOGB', '', ''] },
  { name: 'Tight Squeeze', par: 8, bottles: ['YRYB', 'RBYY', 'BRRB', ''] },
  { name: 'Spice Market', par: 16, bottles: ['RGYB', 'ORYO', 'RYOR', 'GBYO', 'GBBG', '', ''] },
  { name: 'Narrow Neck', par: 10, bottles: ['GGYR', 'BGBR', 'BRRB', 'YYGY', ''] },
  { name: 'Oasis', par: 16, bottles: ['RBRG', 'ORYG', 'PGGO', 'BOOP', 'PPYB', 'BYYR', '', ''] },
  { name: 'Painted Desert', par: 17, bottles: ['PBRO', 'OYGG', 'YYRB', 'ORRG', 'POYB', 'BPGP', '', ''] },
  { name: 'Last Spare', par: 15, bottles: ['GRGY', 'OGRB', 'ROBY', 'BBGO', 'YROY', ''] },
  { name: 'Seven Sands', par: 18, bottles: ['RRYO', 'TPPB', 'BYRB', 'GTYY', 'OGTT', 'ORPO', 'BGGP', '', ''] },
  { name: 'Dune Sea', par: 20, bottles: ['PYRB', 'PBOB', 'BPGR', 'GRPO', 'ORGY', 'OYYG', '', ''] },
  { name: 'Hourglass', par: 12, bottles: ['YBGR', 'BRYY', 'RGBG', 'YGRB', ''] },
  { name: 'Mirage', par: 22, bottles: ['GPBR', 'OTPR', 'YRGT', 'OOBT', 'GYOB', 'BTPY', 'PGRY', '', ''] },
  { name: 'Grand Bazaar', par: 24, bottles: ['GOTT', 'PRYR', 'GYBP', 'BOPP', 'GKKR', 'KBOY', 'BKTG', 'RYOT', '', ''] },
];

/** The title screen's demo: a level and its solution (from scripts/solve.js), played by itself in a loop. */
export const DEMO = {
  level: { name: 'Demo', par: 14, bottles: ['RGBY', 'YBRG', 'BYGR', 'GRYB', '', ''] },
  path: [[0, 4], [0, 5], [1, 0], [3, 5], [3, 4], [3, 1], [0, 3], [1, 0], [1, 5], [1, 4], [2, 0], [2, 3], [2, 4], [2, 5]],
};
