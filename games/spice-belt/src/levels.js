// Level data. See sim.js for the belt tree format.
//   jars     — one letter per jar: h haldi, m mirchi, d dhaniya, j jeera, n namak, x cracked (→ bin)
//   speed    — belt speed at the start (tiles / s); speedUp per second, capped at maxSpeed
//   gap      — belt tiles between jars from one chute; first = travel before the first drop
// `npm run check-levels` checks every level (see scripts/check-levels.js).

// ---------- layouts used by more than one level (box colours and shaky switches vary) ----------

/** 8×5: one switch up to box A, then a second switch: straight to B or down to C. */
const fork3 = (a, b, c, auto1 = 0, auto2 = 0) => ({
  cols: 8,
  rows: 5,
  belt: {
    at: [0, 2],
    dir: 'E',
    path: 'E2',
    auto: auto1,
    split: [
      { dir: 'N', path: 'NE4', box: a },
      { dir: 'E', path: 'E', auto: auto2, split: [{ dir: 'E', path: 'E', box: b }, { dir: 'S', path: 'SE2', box: c }] },
    ],
  },
});

/** 9×5: long road; straight on to A, or up and over to a second switch (B up, C down). */
const longWay = (a, b, c, auto1 = 0, auto2 = 0) => ({
  cols: 9,
  rows: 5,
  belt: {
    at: [0, 4],
    dir: 'E',
    path: 'E2',
    auto: auto1,
    split: [
      { dir: 'E', path: 'E4', box: a },
      { dir: 'N', path: 'N2E2', auto: auto2, split: [{ dir: 'N', path: 'E3', box: b }, { dir: 'S', path: 'E3', box: c }] },
    ],
  },
});

/** 9×7: a switch that splits into two more switches (four boxes); `last` can split box D again. */
const tree4 = (a, b, c, d, auto = [0, 0, 0], last = null) => ({
  cols: 9,
  rows: 7,
  belt: {
    at: [0, 3],
    dir: 'E',
    path: 'E',
    auto: auto[0],
    split: [
      { dir: 'N', path: 'NE2', auto: auto[1], split: [{ dir: 'N', path: 'E4', box: a }, { dir: 'S', path: 'E4', box: b }] },
      {
        dir: 'S',
        path: 'SE2',
        auto: auto[2],
        split: [{ dir: 'N', path: 'E4', box: c }, last ? { dir: 'S', path: 'E2', ...last } : { dir: 'S', path: 'E4', box: d }],
      },
    ],
  },
});

/** 8×4: one branch climbs over and drops across the main belt on a bridge (crossing). */
const bridge = (a, b, c, auto1 = 0, auto2 = 0) => ({
  cols: 8,
  rows: 4,
  belt: {
    at: [0, 1],
    dir: 'E',
    path: 'E',
    auto: auto1,
    split: [
      { dir: 'N', path: 'E2S3E3', box: a },
      { dir: 'E', path: 'E2', auto: auto2, split: [{ dir: 'N', path: 'E2', box: b }, { dir: 'S', path: 'E2', box: c }] },
    ],
  },
});

/** 9×5: two crossings. */
const crossRoads = (a, b, c, auto1 = 0, auto2 = 0) => ({
  cols: 9,
  rows: 5,
  belt: {
    at: [0, 1],
    dir: 'E',
    path: 'E',
    auto: auto1,
    split: [
      { dir: 'N', path: 'E2S3E4', box: a },
      { dir: 'E', path: 'E2', auto: auto2, split: [{ dir: 'N', path: 'E3', box: b }, { dir: 'S', path: 'S2E3', box: c }] },
    ],
  },
});

/** 9×4: two chutes merge into one belt, then two switches (three boxes). */
const twoChutes = (a, b, c, auto = 0) => ({
  cols: 9,
  rows: 4,
  top: { at: [0, 0], dir: 'E', path: 'E2SE2', auto, split: [{ dir: 'N', path: 'E3', box: a }, { dir: 'S', path: 'E', split: [{ dir: 'E', path: 'E', box: b }, { dir: 'S', path: 'E2', box: c }] }] },
  bottom: { at: [0, 2], dir: 'E', path: 'E2N', join: true },
});

/** 10×7: two chutes merge, then a switch into two more switches (four boxes). */
const market = (a, b, c, d, auto = [0, 0, 0]) => ({
  cols: 10,
  rows: 7,
  top: {
    at: [0, 1],
    dir: 'E',
    path: 'E2S2E2',
    auto: auto[0],
    split: [
      { dir: 'N', path: 'NE', auto: auto[1], split: [{ dir: 'N', path: 'E3', box: a }, { dir: 'S', path: 'E3', box: b }] },
      { dir: 'S', path: 'SE', auto: auto[2], split: [{ dir: 'N', path: 'E3', box: c }, { dir: 'S', path: 'E3', box: d }] },
    ],
  },
  bottom: { at: [0, 5], dir: 'E', path: 'E2N2', join: true },
});

/** 9×5: two separate belts; the first one's lower branch crosses the second belt. */
const twoBelts = (a, b, c, d) => ({
  cols: 9,
  rows: 5,
  top: { at: [0, 0], dir: 'E', path: 'E2', split: [{ dir: 'E', path: 'E4', box: a }, { dir: 'S', path: 'S3E5', box: b }] },
  bottom: { at: [0, 3], dir: 'E', path: 'E5', split: [{ dir: 'E', path: 'E', box: c }, { dir: 'N', path: 'NE2', box: d }] },
});

// ---------- the levels ----------
const one = (shape, jars, gap) => [{ ...shape.belt, jars, gap }];
const two = (shape, top, bottom, gap) => [
  { ...shape.top, jars: top, gap: gap * 2, first: 0 },
  { ...shape.bottom, jars: bottom, gap: gap * 2, first: gap },
];
const level = (name, shape, sources, speed, speedUp, maxSpeed) => ({ name, cols: shape.cols, rows: shape.rows, sources, speed, speedUp, maxSpeed });

const firstSort = {
  cols: 6,
  rows: 3,
  belt: { at: [0, 1], dir: 'E', path: 'E2', split: [{ dir: 'N', path: 'E2', box: 'm' }, { dir: 'S', path: 'E2', box: 'h' }] },
};
const quickHands = {
  cols: 7,
  rows: 3,
  belt: { at: [0, 0], dir: 'E', path: 'E2', split: [{ dir: 'E', path: 'E2', box: 'd' }, { dir: 'S', path: 'SE3', box: 'h' }] },
};
const spiceMix = tree4('h', 'm', 'd', null, [0, 0, 0], { split: [{ dir: 'E', path: 'E', box: 'j' }, { dir: 'N', path: 'E2', box: 'n' }] });
const doubleBelt = twoBelts('h', 'm', 'd', 'h');
const festival = tree4('h', 'm', 'd', null, [0, 3.2, 0], { auto: 2.6, split: [{ dir: 'E', path: 'E', box: 'j' }, { dir: 'N', path: 'E2', box: 'n' }] });

export const LEVELS = [
  level('First Sort', firstSort, one(firstSort, 'mhmhhmhh', 3), 0.9, 0.01, 1.2),
  level('Quick Hands', quickHands, one(quickHands, 'hhddhhdhhdhh', 2.6), 1.0, 0.02, 1.4),
  level('Three Boxes', fork3('m', 'h', 'd'), one(fork3('m', 'h', 'd'), 'hdhmmhdhdmdd', 2.5), 1.1, 0.02, 1.6),
  level('Long Way Round', longWay('h', 'm', 'd'), one(longWay('h', 'm', 'd'), 'hhddhmhddhdhdh', 2.5), 1.2, 0.02, 1.8),
  level('Four Spices', tree4('h', 'm', 'd', 'j'), one(tree4('h', 'm', 'd', 'j'), 'jjdjjddmmhdjdjdh', 2.5), 1.2, 0.02, 1.9),
  level('Cracked Jars', fork3('x', 'h', 'm'), one(fork3('x', 'h', 'm'), 'hxmhmhmmhxhxxm', 2.5), 1.3, 0.02, 2.0),
  level('Two Chutes', twoChutes('h', 'm', 'd'), two(twoChutes('h', 'm', 'd'), 'mdmdmdmh', 'hmmddhhd', 2.4), 1.2, 0.02, 1.9),
  level('Shaky Switch', fork3('m', 'h', 'd', 2.5), one(fork3('m', 'h', 'd', 2.5), 'dmddmmdmdmhmmh', 2.6), 1.2, 0.02, 1.9),
  level('Over the Bridge', bridge('h', 'm', 'd'), one(bridge('h', 'm', 'd'), 'dhmhhmhdhmmhhm', 2.5), 1.3, 0.02, 2.0),
  level('Spice Market', market('h', 'm', 'd', 'j'), two(market('h', 'm', 'd', 'j'), 'jdmjdjdjm', 'mhmmhjmdd', 2.4), 1.3, 0.02, 2.0),
  level('Bin Day', tree4('h', 'm', 'x', 'd'), one(tree4('h', 'm', 'x', 'd'), 'hmdxxmhddhddhmhmdm', 2.4), 1.4, 0.025, 2.1),
  level('Two Shaky', longWay('h', 'm', 'd', 3, 2.2), one(longWay('h', 'm', 'd', 3, 2.2), 'hmdhhdhdhmdhhdmh', 2.6), 1.3, 0.02, 2.0),
  level('Cross Roads', crossRoads('h', 'm', 'd'), one(crossRoads('h', 'm', 'd'), 'dmmdmmhhmmhhdmdm', 2.4), 1.4, 0.025, 2.2),
  level('Spice Mix', spiceMix, one(spiceMix, 'jmnhmndmnhndhdndmd', 2.5), 1.4, 0.02, 2.1),
  level('Rush Hour', longWay('m', 'h', 'd'), one(longWay('m', 'h', 'd'), 'hddmdhdhhmdhhdmmdhhm', 2.0), 1.6, 0.03, 2.6),
  level('Double Belt', doubleBelt, [
    { ...doubleBelt.top, jars: 'mmhmmhhmh', gap: 4, first: 0 },
    { ...doubleBelt.bottom, jars: 'hdhdhhddh', gap: 4, first: 2 },
  ], 1.3, 0.02, 2.0),
  level('Shaky Bridge', bridge('h', 'm', 'x', 0, 2.4), one(bridge('h', 'm', 'x', 0, 2.4), 'xhmhmxmhxmmxhxhhxm', 2.4), 1.4, 0.025, 2.2),
  level('Masala Rush', market('h', 'm', 'd', 'x'), two(market('h', 'm', 'd', 'x'), 'mxdmmhhmxm', 'mhdmdmddxm', 2.2), 1.5, 0.025, 2.3),
  level('Bins and Bridges', crossRoads('x', 'h', 'm', 0, 2.6), one(crossRoads('x', 'h', 'm', 0, 2.6), 'hdxxmmhxmhmmxhhdxhhm'.replace(/d/g, 'h'), 2.3), 1.5, 0.025, 2.3),
  level('Festival Rush', festival, one(festival, 'mdhhnjnhhjdnnmdjnnjnmndnmj', 2.4), 1.5, 0.025, 2.4),
];
