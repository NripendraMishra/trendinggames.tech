// Where every prop stands: each level's houses, trees, walls, railings... as poses beside (or on) the road.
// Plain logic, no Three.js or DOM: the scenery draws these poses, the collisions use the same ones, and the
// Node checks can build both. Seeded, so the village is the same on every visit.
import { seededRandom } from './random.js';
import { poseAt, roadWidthAt } from './course.js';
import { createDetours, isInDetour } from './detours.js';

export const SIDE_GROUND = 30; // metres of textured ground beside the road (crops fill it in the khet)
const SCARECROW_REACH = 1.2; // metres either side of the centre line a scarecrow may stand: always one way past
const POTHOLE_EDGE = 0.8; // metres a pothole keeps from the road edge
// the bridge's railing is whole but for a few long stretches broken away, where the car can go over the edge
const BRIDGE_BREAKS = { counts: [3, 4], length: [4, 8], margin: 30, apart: 30, seed: 571 };
const RAILING_SPACING = 2; // metres between the railing's posts; each bar spans the gap between two

/** Returns [{ kit, poses: [{ x, y, z, yaw, scale }] }] for the whole course. */
export function createLayout(course) {
  const { detours, props } = createDetours(course);
  const layout = [...props];
  course.levels.forEach((level, levelIndex) => {
    const span = {
      from: course.levelStarts[levelIndex],
      to: course.levelStarts[levelIndex + 1] ?? course.length,
      isFree: (s) => !isInDetour(detours, s), // the detours bring their own walls
    };
    const random = seededRandom(101 + levelIndex);
    for (const [kit, poses] of PROPS[level.id](course, span, random)) {
      if (poses.length) layout.push({ kit, poses });
    }
  });
  return layout;
}

const PROPS = {
  basti: (course, span, random) => [
    ['pothole', potholes(course, span, random)],
    ...scatter(course, span, random, {
      spacing: 11,
      sides: [1, -1],
      choices: [
        { kit: 'house', weight: 0.72, gap: [3, 5] }, // narrow lanes: houses right at the road
        { kit: 'peepal', weight: 0.14, gap: [3, 5] },
        { kit: 'swing', weight: 0.14, gap: [2, 3] },
      ],
    }),
    ...scatter(course, span, random, { spacing: 25, sides: [1, -1], choices: [{ kit: 'peepal', weight: 1, gap: [12, 20] }] }),
  ],
  khet: (course, span, random) => [
    ['pothole', potholes(course, span, random)],
    ['crop', cropRows(course, span, random)],
    ['scarecrow', scarecrowsOnRoad(course, span, random)],
    ...scatter(course, span, random, {
      spacing: 35,
      sides: [1, -1],
      choices: [
        { kit: 'haystack', weight: 0.45, gap: [4, 22] },
        { kit: 'peepal', weight: 0.3, gap: [5, 25] },
        { kit: 'hut', weight: 0.25, gap: [6, 14] },
      ],
    }),
  ],
  shamshaan: (course, span, random) => [
    ['pothole', potholes(course, span, random)],
    ['wall', line(course, span, random, { spacing: 4.2, sides: [1, -1], gap: 2.5, skip: 0.2 })],
    ...scatter(course, span, random, {
      spacing: 16,
      sides: [1, -1],
      choices: [
        { kit: 'pyre', weight: 0.4, gap: [5, 12] },
        { kit: 'deadTree', weight: 0.4, gap: [4, 14] },
        { kit: null, weight: 0.2 },
      ],
    }),
    // drawn only at night (props.js GORE_KITS). After the other props, so their seeded places stay the same.
    // Corpses lie between the road and the wall, in the headlights; blood is on the road itself.
    ...scatter(course, span, random, { spacing: 30, sides: [1, -1], choices: [{ kit: 'corpse', weight: 0.6, gap: [0.4, 1.4] }, { kit: null, weight: 0.4 }] }),
    ...scatter(course, span, random, { spacing: 30, sides: [1, -1], choices: [{ kit: 'bloodStain', weight: 0.5, gap: [-1.6, -0.6] }, { kit: null, weight: 0.5 }] }),
  ],
  nadi: (course, span, random) => [
    ['pothole', potholes(course, span, random)],
    ['mud', line(course, span, random, { spacing: 90, offset: 40, sides: [0], skip: 0.2 })],
    ...scatter(course, span, random, { spacing: 4, sides: [1], choices: [{ kit: 'reeds', weight: 1, gap: [1.5, 6], y: -1.5 }] }),
    ...scatter(course, span, random, {
      spacing: 14,
      sides: [-1],
      choices: [
        { kit: 'peepal', weight: 0.35, gap: [4, 18] },
        { kit: 'boulder', weight: 0.45, gap: [1.5, 10] },
        { kit: null, weight: 0.2 },
      ],
    }),
  ],
  pul: (course, span, random) => [
    ['railingPost', railing(course, span, 0)],
    ['railingBar', railing(course, span, RAILING_SPACING / 2)],
    ['bridgeBeam', line(course, span, random, { spacing: 2, offset: 1, sides: [1, -1], gap: 0.15 })],
    ['bridgePillar', line(course, span, random, { spacing: 25, sides: [1, -1], gap: -0.3 })],
  ],
  highway: (course, span, random) => [
    ['lamp', line(course, span, random, { spacing: 40, sides: [1, -1], gap: 1 })],
    ['laneDash', line(course, span, random, { spacing: 9, sides: [0] })],
    ['sign', line(course, span, random, { spacing: 250, offset: 120, sides: [-1], gap: 3 })],
    ...scatter(course, span, random, { spacing: 30, sides: [1, -1], choices: [{ kit: 'peepal', weight: 1, gap: [8, 25] }] }),
  ],
};

/**
 * The stretches of the bridge's railing that have broken away: [{ side (+1 left, -1 right), from, to }] in s,
 * seeded, kept off the bridge's ends and apart from each other.
 */
export function bridgeBreaks(course) {
  const levelIndex = course.levels.findIndex((level) => level.id === 'pul');
  const from = course.levelStarts[levelIndex] + BRIDGE_BREAKS.margin;
  const to = course.levelStarts[levelIndex + 1] - BRIDGE_BREAKS.margin;
  const random = seededRandom(BRIDGE_BREAKS.seed);
  const count = BRIDGE_BREAKS.counts[Math.floor(random() * BRIDGE_BREAKS.counts.length)];
  const breaks = [];
  while (breaks.length < count) {
    const length = BRIDGE_BREAKS.length[0] + random() * (BRIDGE_BREAKS.length[1] - BRIDGE_BREAKS.length[0]);
    const start = from + random() * (to - from - length);
    const side = random() < 0.5 ? 1 : -1;
    const isApart = breaks.every((other) => start > other.to + BRIDGE_BREAKS.apart || start + length < other.from - BRIDGE_BREAKS.apart);
    if (isApart) breaks.push({ side, from: start, to: start + length });
  }
  return breaks.sort((a, b) => a.from - b.from);
}

// the railing's posts (offset 0) or bars (offset: half a spacing, between two posts) on both sides, none where a
// stretch has broken away (a bar reaches half a spacing either way of its centre)
function railing(course, span, offset) {
  const breaks = bridgeBreaks(course);
  const reach = offset === 0 ? 0 : RAILING_SPACING / 2;
  const isBroken = (s, side) => breaks.some((stretch) => stretch.side === side && s + reach > stretch.from && s - reach < stretch.to);
  const poses = [];
  for (let s = span.from + offset; s < span.to; s += RAILING_SPACING) {
    for (const side of [1, -1]) {
      if (!isBroken(s, side)) poses.push(propPose(course, s, side, 0.1, 0));
    }
  }
  return poses;
}

/** Props at a fixed spacing at gap metres beyond the road edge (side 0 = on the centre line). */
function line(course, span, random, { spacing, sides, gap = 0, skip = 0, offset = 0 }) {
  const poses = [];
  for (let s = span.from + offset; s < span.to; s += spacing) {
    if (!span.isFree(s)) continue;
    for (const side of sides) {
      if (random() < skip) continue;
      poses.push(propPose(course, s, side, gap, 0));
    }
  }
  return poses;
}

/** Props at roughly the spacing, each spot picking one choice by weight (kit null = leave the spot empty). */
function scatter(course, span, random, { spacing, sides, choices }) {
  const posesByKit = new Map();
  for (let s = span.from + spacing * random(); s < span.to; s += spacing * (0.8 + 0.4 * random())) {
    if (!span.isFree(s)) continue;
    for (const side of sides) {
      const choice = pickByWeight(choices, random());
      if (!choice.kit) continue;
      const gap = choice.gap[0] + random() * (choice.gap[1] - choice.gap[0]);
      if (!posesByKit.has(choice.kit)) posesByKit.set(choice.kit, []);
      posesByKit.get(choice.kit).push(propPose(course, s, side, gap, choice.y ?? 0, 0.85 + 0.3 * random()));
    }
  }
  return [...posesByKit.entries()];
}

// "scarecrows in the way": standing on the road itself, so the driver has to steer round them
function scarecrowsOnRoad(course, span, random) {
  const poses = [];
  for (let s = span.from + 60; s < span.to - 20; s += 90 + 60 * random()) {
    if (!span.isFree(s)) continue;
    const pose = poseAt(course, s, (random() * 2 - 1) * SCARECROW_REACH);
    poses.push({ x: pose.x, y: 0, z: pose.z, yaw: pose.heading, scale: 1 });
  }
  return poses;
}

// the tarmac has broken through to the earth here and there
function potholes(course, span, random) {
  const poses = [];
  for (let s = span.from + 30 * random(); s < span.to; s += 15 + 30 * random()) {
    if (!span.isFree(s)) continue;
    const reach = roadWidthAt(course, s) / 2 - POTHOLE_EDGE;
    const pose = poseAt(course, s, (random() * 2 - 1) * reach);
    poses.push({ x: pose.x, y: 0, z: pose.z, yaw: random() * Math.PI, scale: 0.7 + 0.6 * random() });
  }
  return poses;
}

function cropRows(course, span, random) {
  const poses = [];
  for (let gap = 2; gap <= SIDE_GROUND - 2; gap += 2.5) {
    poses.push(...line(course, span, random, { spacing: 3, offset: random() * 3, sides: [1, -1], gap, skip: 0.1 }));
  }
  return poses;
}

function pickByWeight(choices, roll) {
  let total = 0;
  for (const choice of choices) {
    total += choice.weight;
    if (roll < total) return choice;
  }
  return choices[choices.length - 1];
}

// faces the road: a prop's +x side points at the road (props on the right are turned round)
function propPose(course, s, side, gap, y, scale = 1) {
  const lateral = side === 0 ? 0 : side * (roadWidthAt(course, s) / 2 + gap);
  const pose = poseAt(course, s, lateral);
  return { x: pose.x, y, z: pose.z, yaw: pose.heading + (side < 0 ? Math.PI : 0), scale };
}
