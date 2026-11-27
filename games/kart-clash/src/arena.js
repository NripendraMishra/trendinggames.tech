// Arenas: a rounded-rectangle floor (world units, about 1 unit = 1 cm of kart) with fixed obstacles and loose cones.
// tyres = round tyre stacks {x, y, r}; crates = wooden barriers {x, y, w, h} (centre + size, axis aligned);
// island = the big round tyre ring in the middle {x, y, r}; cones = loose cones {x, y} that karts knock around;
// boxes = item boxes {x, y}; starts = where the karts line up {x, y, a} (a = heading in radians, 0 = facing right).

function ringStarts(cx, cy, rad, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = Math.PI / 2 + (i / n) * Math.PI * 2; // first spot under the island
    // facing along the ring, clockwise on screen
    out.push({ x: cx + Math.cos(t) * rad, y: cy + Math.sin(t) * rad, a: t + Math.PI / 2 });
  }
  return out;
}

export const ARENAS = [
  {
    id: 'sunny-ring',
    name: 'Sunny Ring',
    w: 2400,
    h: 1600,
    r: 280,
    island: { x: 1200, y: 800, r: 170 },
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
    starts: ringStarts(1200, 800, 440, 8),
  },
];
