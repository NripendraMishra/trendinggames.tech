// Levels. Each bottle is a string of colour letters (sim.js COLORS), bottom → top; '' is an empty bottle.
// Every colour appears exactly CAP (4) times. par = the fewest moves (found by a search; the level checker will
// set and confirm it). Step 2: three test levels; the real 20 come in step 3.
export const LEVELS = [
  { name: 'First Pour', par: 3, bottles: ['RRYY', 'YYRR', ''] },
  { name: 'Four Colours', par: 13, bottles: ['RYBG', 'GBYR', 'BRGY', 'YGRB', '', ''] },
  { name: 'Full Shelf', par: 21, bottles: ['BPOO', 'RBYG', 'YYOB', 'PORG', 'TRTR', 'BTGP', 'PGYT', '', ''] },
];
