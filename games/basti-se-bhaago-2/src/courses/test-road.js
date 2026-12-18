// Build step 3's test road, 1.2 km: the look test's bend, a ravine, two hairpins up the hillside, a cutting at the pass
// and the way down with the gorge on the car's own side.
// turn: degrees over the section, + = left. rise: %. gorge: the side it falls away on ('none' = rock on both sides).

const HAIRPIN = { length: 23, rise: 3.5, edge: 'parapet' }; // half of one: 88° in 23 m is a 15 m radius

export const testRoad = {
  name: 'Test road',
  lines: [],
  tornAt: 109, // metres along: the barrier is torn there, right behind her
  // every kind of visit once or twice, closer together than a level would have them
  naina: {
    speed: 9.5, // m/s: a careful driver averages 11.4
    visits: [
      { kind: 'stand', at: 108, offset: 3.5 },
      { kind: 'fake', at: 190 },
      { kind: 'stand', at: 280, offset: -3.4 }, // the next bend, and there she is again
      { kind: 'backSeat', at: 325 },
      { kind: 'sideSeat', at: 475 },
      { kind: 'stand', at: 700, offset: -1.7 }, // in the car's own lane
      { kind: 'sideSeat', at: 775 },
      { kind: 'backSeat', at: 870 },
      { kind: 'stand', at: 1080, offset: 1.5 },
    ],
  },
  milestones: [{ s: 34, number: 42 }, { s: 1034, number: 41 }],
  sights: [0, 72, 205, 300, 425, 560, 690, 830, 930, 1030], // where the J key jumps to
  sections: [
    { length: 88, turn: 0, rise: 4.5, gorge: 'right', edge: 'parapet' },
    { length: 8, turn: 11, rise: 4.5, gorge: 'right', edge: 'parapet' },
    { length: 26, turn: 35, rise: 4.5, gorge: 'right', edge: 'barrier' },
    { length: 60, turn: 82, rise: 4.5, gorge: 'right', edge: 'parapet' },
    { length: 50, turn: 0, rise: 6, gorge: 'right', edge: 'open' },
    { length: 86, turn: -110, rise: 4, gorge: 'right', edge: 'barrier' }, // round a ravine
    { length: 92, turn: 0, rise: 7, gorge: 'right', edge: 'open' },
    { ...HAIRPIN, turn: 88, gorge: 'right' },
    { ...HAIRPIN, turn: 88, gorge: 'left' },
    { length: 60, turn: -35, rise: 7, gorge: 'left', edge: 'open' },
    { length: 60, turn: 20, rise: 7, gorge: 'left', edge: 'barrier' },
    { ...HAIRPIN, turn: -88, gorge: 'left' },
    { ...HAIRPIN, turn: -88, gorge: 'right' },
    { length: 60, turn: 45, rise: 5, gorge: 'right', edge: 'parapet' },
    { length: 50, turn: -35, rise: 3, gorge: 'right', edge: 'open' },
    { length: 70, turn: 30, rise: 0, gorge: 'none', edge: 'open' }, // the pass
    { length: 70, turn: 60, rise: -6, gorge: 'left', edge: 'parapet' },
    { length: 70, turn: -75, rise: -8, gorge: 'left', edge: 'open' },
    { length: 60, turn: 70, rise: -7, gorge: 'left', edge: 'barrier' },
    { length: 80, turn: -20, rise: -5, gorge: 'left', edge: 'open' },
    { length: 118, turn: 95, rise: -4, gorge: 'left', edge: 'parapet' },
  ],
};
