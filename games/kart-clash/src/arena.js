// Arenas: a rounded-rectangle floor (world units, about 1 unit = 1 cm of kart; r = corner radius, r = h / 2 gives a
// stadium, r = w / 2 = h / 2 a round bowl) with fixed obstacles, loose cones and floor features.
// islands = big round tyre rings {x, y, r}; tyres = round tyre stacks {x, y, r} (bumper: true = a pinball bumper that
// kicks karts back); crates = wooden barriers {x, y, w, h} (centre + size, axis aligned); cones = loose cones {x, y};
// boxes = item boxes {x, y}; pads = boost pads {x, y, a}; mud / ice = patches {x, y, rx, ry} (ellipses);
// rings = painted circles with arrows {x, y, r}; starts = where the karts line up {x, y, a} (a = heading, 0 = right).
// floor / outside = the look of the floor and of the ground round the arena. skill = the 7 bots' skills.
// The arenas get harder in order: tighter layouts, tricky ground and sharper bots.

const TAU = Math.PI * 2;

/** n start spots on an ellipse round (cx, cy), facing along it clockwise; phase turns the first spot round. */
function ringStarts(cx, cy, rx, ry, n, phase = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = Math.PI / 2 + phase + (i / n) * TAU; // first spot under the middle
    // heading = the ellipse's tangent, clockwise on screen
    out.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry, a: Math.atan2(Math.cos(t) * ry, -Math.sin(t) * rx) });
  }
  return out;
}

const row = (x0, x1, n, y) => Array.from({ length: n }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / (n - 1), y }));
const col = (y0, y1, n, x) => Array.from({ length: n }, (_, i) => ({ x, y: y0 + ((y1 - y0) * i) / (n - 1) }));
const bots = (easy, normal, hard) => [...Array(easy).fill('easy'), ...Array(normal).fill('normal'), ...Array(hard).fill('hard')];

const DEFAULTS = { islands: [], tyres: [], crates: [], cones: [], boxes: [], pads: [], mud: [], ice: [], rings: [], floor: 'asphalt', outside: 'grass' };
const arena = (o) => ({ ...DEFAULTS, ...o });

export const ARENAS = [
  // 1. the first arena: one island to drive round, lots of room, easy bots
  arena({
    id: 'sunny-ring',
    name: 'Sunny Ring',
    w: 2400,
    h: 1600,
    r: 280,
    skill: bots(7, 0, 0),
    islands: [{ x: 1200, y: 800, r: 170 }],
    rings: [{ x: 1200, y: 800, r: 440 }],
    tyres: [
      { x: 620, y: 440, r: 46 },
      { x: 1780, y: 440, r: 46 },
      { x: 620, y: 1160, r: 46 },
      { x: 1780, y: 1160, r: 46 },
    ],
    crates: [
      { x: 1200, y: 250, w: 260, h: 46 },
      { x: 1200, y: 1350, w: 260, h: 46 },
    ],
    cones: [
      ...[620, 720, 820, 920, 1020].map((y) => ({ x: 300, y: y - 20 })),
      ...[620, 720, 820, 920, 1020].map((y) => ({ x: 2100, y: y - 20 })),
      { x: 880, y: 560 },
      { x: 1520, y: 560 },
      { x: 880, y: 1040 },
      { x: 1520, y: 1040 },
    ],
    boxes: [
      { x: 760, y: 800 },
      { x: 1640, y: 800 },
      { x: 1200, y: 470 },
      { x: 1200, y: 1130 },
      { x: 430, y: 300 },
      { x: 1970, y: 300 },
      { x: 430, y: 1300 },
      { x: 1970, y: 1300 },
    ],
    starts: ringStarts(1200, 800, 440, 440, 8),
  }),

  // 2. a concrete yard split by crate walls: four rooms round an open middle with a box in it
  arena({
    id: 'crate-yard',
    name: 'Crate Yard',
    w: 2400,
    h: 1600,
    r: 160,
    floor: 'concrete',
    skill: bots(5, 2, 0),
    crates: [
      { x: 735, y: 800, w: 430, h: 46 },
      { x: 1665, y: 800, w: 430, h: 46 },
      { x: 1200, y: 395, w: 46, h: 330 },
      { x: 1200, y: 1205, w: 46, h: 330 },
      { x: 600, y: 360, w: 92, h: 92 },
      { x: 1800, y: 360, w: 92, h: 92 },
      { x: 600, y: 1240, w: 92, h: 92 },
      { x: 1800, y: 1240, w: 92, h: 92 },
    ],
    tyres: [
      { x: 230, y: 800, r: 46 },
      { x: 2170, y: 800, r: 46 },
    ],
    cones: [...row(930, 1470, 5, 610), ...row(930, 1470, 5, 990), ...col(300, 520, 3, 960), ...col(1080, 1300, 3, 1440)],
    boxes: [
      { x: 1200, y: 800 },
      { x: 860, y: 560 },
      { x: 1540, y: 560 },
      { x: 860, y: 1040 },
      { x: 1540, y: 1040 },
      { x: 1200, y: 120 },
      { x: 1200, y: 1480 },
    ],
    starts: ringStarts(1200, 800, 600, 470, 8, Math.PI / 8),
  }),

  // 3. a stadium with two islands: a figure of eight, boost pads where the loops meet
  arena({
    id: 'twin-rings',
    name: 'Twin Rings',
    w: 3000,
    h: 1600,
    r: 800,
    skill: bots(3, 4, 0),
    islands: [
      { x: 1000, y: 800, r: 170 },
      { x: 2000, y: 800, r: 170 },
    ],
    rings: [
      { x: 1000, y: 800, r: 420 },
      { x: 2000, y: 800, r: 420 },
    ],
    tyres: [
      { x: 1500, y: 230, r: 50 },
      { x: 1500, y: 1370, r: 50 },
    ],
    pads: [
      { x: 1500, y: 600, a: 0 },
      { x: 1500, y: 1000, a: Math.PI },
    ],
    cones: [...col(700, 900, 3, 1500), ...row(820, 1180, 3, 120), ...row(1820, 2180, 3, 1480)],
    boxes: [
      { x: 1500, y: 450 },
      { x: 1500, y: 1150 },
      { x: 1000, y: 330 },
      { x: 1000, y: 1270 },
      { x: 2000, y: 330 },
      { x: 2000, y: 1270 },
      { x: 420, y: 800 },
      { x: 2580, y: 800 },
    ],
    starts: [...ringStarts(1000, 800, 400, 400, 4, Math.PI / 4), ...ringStarts(2000, 800, 400, 400, 4, Math.PI / 4)],
  }),

  // 4. dirt and sand: a mud pit in the middle (with a box in it as bait) slows you down
  arena({
    id: 'dust-bowl',
    name: 'Dust Bowl',
    w: 2400,
    h: 1700,
    r: 300,
    floor: 'dirt',
    outside: 'sand',
    skill: bots(1, 6, 0),
    mud: [
      { x: 1200, y: 850, rx: 330, ry: 220 },
      { x: 520, y: 420, rx: 160, ry: 105 },
      { x: 1880, y: 1280, rx: 160, ry: 105 },
    ],
    tyres: [
      { x: 700, y: 1170, r: 50 },
      { x: 1700, y: 530, r: 50 },
      { x: 330, y: 850, r: 40 },
      { x: 2070, y: 850, r: 40 },
    ],
    crates: [
      { x: 1200, y: 270, w: 300, h: 46 },
      { x: 1200, y: 1430, w: 300, h: 46 },
    ],
    cones: [...row(1700, 2000, 4, 330), ...row(400, 700, 4, 1370), { x: 900, y: 600 }, { x: 1500, y: 1100 }],
    boxes: [
      { x: 1200, y: 850 },
      { x: 600, y: 850 },
      { x: 1800, y: 850 },
      { x: 1200, y: 520 },
      { x: 1200, y: 1180 },
      { x: 380, y: 1400 },
      { x: 2020, y: 300 },
    ],
    starts: ringStarts(1200, 850, 640, 520, 8, Math.PI / 8),
  }),

  // 5. a frozen rink: a big sheet of ice in the middle, the karts slide and drifts go wide
  arena({
    id: 'frost-rink',
    name: 'Frost Rink',
    w: 2400,
    h: 1600,
    r: 400,
    floor: 'snow',
    outside: 'snow',
    skill: bots(0, 7, 0),
    ice: [
      { x: 1200, y: 800, rx: 640, ry: 360 },
      { x: 300, y: 800, rx: 120, ry: 250 },
      { x: 2100, y: 800, rx: 120, ry: 250 },
    ],
    islands: [{ x: 1200, y: 800, r: 120 }],
    tyres: [
      { x: 680, y: 330, r: 44 },
      { x: 1720, y: 330, r: 44 },
      { x: 680, y: 1270, r: 44 },
      { x: 1720, y: 1270, r: 44 },
    ],
    cones: [...row(1000, 1400, 5, 150), ...row(1000, 1400, 5, 1450)],
    boxes: [
      { x: 1200, y: 540 },
      { x: 1200, y: 1060 },
      { x: 820, y: 800 },
      { x: 1580, y: 800 },
      { x: 380, y: 380 },
      { x: 2020, y: 380 },
      { x: 380, y: 1220 },
      { x: 2020, y: 1220 },
    ],
    starts: ringStarts(1200, 800, 520, 500, 8, Math.PI / 8),
  }),

  // 6. pinball: bumpers that throw you back, boost pads along the edges
  arena({
    id: 'pinball-park',
    name: 'Pinball Park',
    w: 2200,
    h: 1700,
    r: 260,
    skill: bots(0, 5, 2),
    tyres: [
      { x: 1100, y: 850, r: 90, bumper: true },
      { x: 620, y: 520, r: 55, bumper: true },
      { x: 1100, y: 400, r: 55, bumper: true },
      { x: 1580, y: 520, r: 55, bumper: true },
      { x: 620, y: 1180, r: 55, bumper: true },
      { x: 1100, y: 1300, r: 55, bumper: true },
      { x: 1580, y: 1180, r: 55, bumper: true },
    ],
    pads: [
      { x: 230, y: 850, a: -Math.PI / 2 },
      { x: 1970, y: 850, a: Math.PI / 2 },
      { x: 1100, y: 170, a: 0 },
      { x: 1100, y: 1530, a: Math.PI },
    ],
    cones: [...col(500, 700, 3, 230), ...col(1000, 1200, 3, 1970)],
    boxes: [
      { x: 820, y: 850 },
      { x: 1380, y: 850 },
      { x: 1100, y: 620 },
      { x: 1100, y: 1080 },
      { x: 330, y: 330 },
      { x: 1870, y: 330 },
      { x: 330, y: 1370 },
      { x: 1870, y: 1370 },
    ],
    starts: ringStarts(1100, 850, 760, 600, 8, Math.PI / 8),
  }),

  // 7. a round bowl with a ring of boost pads: fast and loud, hard bots
  arena({
    id: 'boost-bowl',
    name: 'Boost Bowl',
    w: 2200,
    h: 2200,
    r: 1100,
    skill: bots(0, 4, 3),
    islands: [{ x: 1100, y: 1100, r: 200 }],
    rings: [{ x: 1100, y: 1100, r: 640 }],
    pads: Array.from({ length: 6 }, (_, i) => {
      const t = (i / 6) * TAU + TAU / 12;
      return { x: 1100 + Math.cos(t) * 440, y: 1100 + Math.sin(t) * 440, a: t + Math.PI / 2 };
    }),
    tyres: Array.from({ length: 4 }, (_, i) => {
      const t = (i / 4) * TAU + TAU / 8;
      return { x: 1100 + Math.cos(t) * 820, y: 1100 + Math.sin(t) * 820, r: 50 };
    }),
    cones: Array.from({ length: 12 }, (_, i) => {
      const t = (i / 12) * TAU;
      return { x: 1100 + Math.cos(t) * 290, y: 1100 + Math.sin(t) * 290 };
    }),
    boxes: [
      ...Array.from({ length: 4 }, (_, i) => {
        const t = (i / 4) * TAU;
        return { x: 1100 + Math.cos(t) * 440, y: 1100 + Math.sin(t) * 440 };
      }),
      ...Array.from({ length: 4 }, (_, i) => {
        const t = (i / 4) * TAU;
        return { x: 1100 + Math.cos(t) * 860, y: 1100 + Math.sin(t) * 860 };
      }),
    ],
    starts: ringStarts(1100, 1100, 640, 640, 8, Math.PI / 8),
  }),

  // 8. the big final: a bit of everything, all bots hard
  arena({
    id: 'grand-clash',
    name: 'Grand Clash',
    w: 3000,
    h: 2000,
    r: 360,
    skill: bots(0, 4, 3),
    islands: [{ x: 1500, y: 1000, r: 180 }],
    rings: [{ x: 1500, y: 1000, r: 520 }],
    tyres: [
      { x: 820, y: 1000, r: 60, bumper: true },
      { x: 2180, y: 1000, r: 60, bumper: true },
      { x: 450, y: 480, r: 46 },
      { x: 2550, y: 480, r: 46 },
      { x: 450, y: 1520, r: 46 },
      { x: 2550, y: 1520, r: 46 },
    ],
    crates: [
      { x: 850, y: 420, w: 46, h: 300 },
      { x: 2150, y: 420, w: 46, h: 300 },
      { x: 850, y: 1580, w: 46, h: 300 },
      { x: 2150, y: 1580, w: 46, h: 300 },
    ],
    mud: [{ x: 1500, y: 300, rx: 280, ry: 120 }],
    ice: [{ x: 1500, y: 1700, rx: 320, ry: 140 }],
    pads: [
      { x: 1500, y: 620, a: 0 },
      { x: 1500, y: 1380, a: Math.PI },
      { x: 260, y: 1000, a: -Math.PI / 2 },
      { x: 2740, y: 1000, a: Math.PI / 2 },
    ],
    cones: [...row(1300, 1700, 5, 120), ...col(800, 1200, 4, 540), ...col(800, 1200, 4, 2460)],
    boxes: [
      { x: 1500, y: 300 },
      { x: 1500, y: 1700 },
      { x: 1100, y: 1000 },
      { x: 1900, y: 1000 },
      { x: 600, y: 1000 },
      { x: 2400, y: 1000 },
      { x: 450, y: 250 },
      { x: 2550, y: 250 },
      { x: 450, y: 1750 },
      { x: 2550, y: 1750 },
    ],
    starts: ringStarts(1500, 1000, 640, 560, 8, Math.PI / 8),
  }),
];
