// Step 1 test patches (the real levels with orders and a seed bag come in steps 2–3).
// One string per row: a digit is a tier (1 seed … 6 prize pumpkin), '.' is empty soil.
export const LEVELS = [
  {
    name: 'First Sprouts',
    grid: [
      '11.2.', //
      '1..2.',
      '.3..3',
      '4.5..',
      '4.5.6',
    ],
  },
  {
    name: 'Long Row',
    grid: [
      '1.2.1.', //
      '..3..2',
      '4..1.3',
      '.5.4..',
      '6..5.1',
    ],
  },
  {
    name: 'Big Field',
    grid: [
      '1.1.2.2', //
      '.3...3.',
      '4.1.1.4',
      '...5...',
      '2.5.6.2',
      '.1...1.',
    ],
  },
];
