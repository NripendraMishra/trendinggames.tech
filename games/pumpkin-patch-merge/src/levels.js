// Levels. grid: one string per row; a digit is a plant tier (1 seed … 6 prize pumpkin), 'w' a weed, '#' a rock,
// '.' empty soil. bag: how many drops the seed bag holds, the chance a drop is a sprout or a weed, and the random
// seed for where drops land. orders: [tier, count] — filled in this order, SHOWN_ORDERS (3) on screen at once.
// Step 2 test levels; the real 20 come in step 3.
export const LEVELS = [
  {
    name: 'First Order',
    grid: [
      '....', //
      '....',
      '....',
      '....',
    ],
    bag: { seeds: 12, seed: 11 },
    orders: [
      [2, 1],
      [3, 1],
    ],
  },
  {
    name: 'Stony Corner',
    grid: [
      '#....', //
      '.....',
      '..#..',
      '.....',
    ],
    bag: { seeds: 26, sprout: 0.1, weed: 0.1, seed: 5 },
    orders: [
      [3, 2],
      [2, 2],
      [4, 1],
    ],
  },
  {
    name: 'Weedy Patch',
    grid: [
      'w...w', //
      '..1..',
      '.#.#.',
      '..1..',
      'w...w',
    ],
    bag: { seeds: 40, sprout: 0.15, weed: 0.12, seed: 9 },
    orders: [
      [4, 1],
      [3, 2],
      [5, 1],
      [2, 2],
    ],
  },
  {
    name: 'Tight Squeeze',
    grid: [
      '#..', //
      '...',
      '..#',
    ],
    bag: { seeds: 24, weed: 0.15, seed: 3 },
    orders: [[5, 1]],
  },
];
