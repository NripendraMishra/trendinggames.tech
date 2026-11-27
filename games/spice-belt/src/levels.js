// Level data. See sim.js for the belt tree format.
//   jars     — colours dropped, in order
//   speed    — belt speed at the start (tiles / s); speedUp per second, capped at maxSpeed
//   gap      — space between jars on the belt (tiles)
export const LEVELS = [
  {
    name: 'Test Belt',
    cols: 8,
    rows: 5,
    speed: 1.2,
    speedUp: 0.02,
    maxSpeed: 2.2,
    gap: 2.5,
    jars: ['haldi', 'mirchi', 'dhaniya', 'haldi', 'mirchi', 'mirchi', 'dhaniya', 'haldi', 'dhaniya', 'mirchi'],
    sources: [
      {
        at: [0, 2],
        dir: 'E',
        path: 'EE',
        split: [
          { dir: 'N', path: 'NEEEE', box: 'mirchi' },
          {
            dir: 'E',
            path: 'E',
            split: [
              { dir: 'E', path: 'E', box: 'haldi' },
              { dir: 'S', path: 'SEE', box: 'dhaniya' },
            ],
          },
        ],
      },
    ],
  },
];
