// The course: the 6 levels as one continuous road. Plain logic, no Three.js or DOM (the scenery, the game
// and the Node checks all use it).
// Same directions as the car: heading 0 = driving towards -z, a positive heading turns left.
// lateral = signed distance from the road's centre line, positive = left of the driving direction.

const STEP = 1; // metres between centre-line points: fine enough that the straight lines between them look curved
const WIDTH_BLEND = 20; // metres at the start of a level over which the road width changes, so the edge has no step

// Each piece: [length in metres, radius in metres (+ = left turn, - = right turn, 0 = straight)].
// Radii stay 40 m or more: the scenery strips beside the road (30 m) would fold over themselves on tighter turns.
// The turns of each level add up to about zero, so the road never crosses itself (checked in Node).
export const LEVELS = [
  { id: 'basti', roadWidth: 4.5, pieces: [[80, 0], [50, 40], [70, 0], [60, -40], [60, 0], [40, 40], [80, 0], [30, -40], [130, 0]] },
  { id: 'khet', roadWidth: 6, pieces: [[150, 0], [120, 200], [150, 0], [200, -200], [80, 200], [100, 0]] },
  { id: 'shamshaan', roadWidth: 5, pieces: [[100, 0], [70, -60], [80, 0], [140, 60], [60, 0], [70, -60], [80, 0]] },
  // ends with a left turn towards the river, onto the bridge
  { id: 'nadi', roadWidth: 5, pieces: [[120, 0], [150, -150], [100, 0], [150, 150], [100, 0], [80, 50]] },
  { id: 'pul', roadWidth: 3.6, pieces: [[300, 0]] },
  // the turn back off the bridge onto the highway
  { id: 'highway', roadWidth: 10, pieces: [[100, -62.5], [500, 0]] },
];

/** Builds the centre line: points every STEP metres with their heading and level. */
export function createCourse(levels = LEVELS) {
  const points = [];
  const levelStarts = [];
  let x = 0;
  let z = 0;
  let heading = 0;
  let s = 0;
  levels.forEach((level, levelIndex) => {
    levelStarts.push(s);
    for (const [length, radius] of level.pieces) {
      const curvature = radius === 0 ? 0 : 1 / radius;
      for (let travelled = 0; travelled < length; travelled += STEP) {
        points.push({ x, z, heading, s, levelIndex });
        heading += curvature * STEP;
        x -= Math.sin(heading) * STEP;
        z -= Math.cos(heading) * STEP;
        s += STEP;
      }
    }
  });
  points.push({ x, z, heading, s, levelIndex: levels.length - 1 });
  return { levels, points, levelStarts, length: s };
}

export function levelIndexAt(course, s) {
  return pointAt(course, s).levelIndex;
}

export function roadWidthAt(course, s) {
  const levelIndex = levelIndexAt(course, s);
  const width = course.levels[levelIndex].roadWidth;
  if (levelIndex === 0) return width;
  const intoLevel = s - course.levelStarts[levelIndex];
  if (intoLevel >= WIDTH_BLEND) return width;
  const previousWidth = course.levels[levelIndex - 1].roadWidth;
  return previousWidth + (width - previousWidth) * (intoLevel / WIDTH_BLEND);
}

/** The position and heading at distance s along the road, moved sideways by lateral (+ = left). */
export function poseAt(course, s, lateral = 0) {
  const clamped = Math.min(Math.max(s, 0), course.length);
  const index = Math.min(Math.floor(clamped / STEP), course.points.length - 2);
  const a = course.points[index];
  const b = course.points[index + 1];
  const t = (clamped - a.s) / STEP;
  const heading = a.heading + (b.heading - a.heading) * t;
  return {
    x: a.x + (b.x - a.x) * t - Math.cos(heading) * lateral,
    z: a.z + (b.z - a.z) * t + Math.sin(heading) * lateral,
    heading,
  };
}

/**
 * Where a position is on the road: { index, s, lateral }. Searches only near hintIndex (the car's last answer):
 * the car moves well under a metre per step, and a full search could jump to another part of the road.
 */
export function locate(course, x, z, hintIndex) {
  const first = Math.max(0, hintIndex - 20);
  const last = Math.min(course.points.length - 1, hintIndex + 40);
  let bestIndex = first;
  let bestDistance = Infinity;
  for (let i = first; i <= last; i++) {
    const point = course.points[i];
    const distance = (point.x - x) ** 2 + (point.z - z) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }
  const point = course.points[bestIndex];
  const dx = x - point.x;
  const dz = z - point.z;
  const forward = -Math.sin(point.heading) * dx - Math.cos(point.heading) * dz;
  const lateral = -Math.cos(point.heading) * dx + Math.sin(point.heading) * dz;
  return { index: bestIndex, s: Math.min(Math.max(point.s + forward, 0), course.length), lateral };
}

function pointAt(course, s) {
  const index = Math.min(Math.max(Math.floor(s / STEP), 0), course.points.length - 1);
  return course.points[index];
}
