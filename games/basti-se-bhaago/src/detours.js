// Where the road is shut, and the galis round each block. In the basti, khet and shamshaan the road is blocked
// in two places (a fallen tree, an overturned bailgadi, rubble); a wall runs along both sides of the road there,
// with a gali behind it on each side. Only one gali comes back to the road past the block; the other ends in a
// yard where the car has to turn round (lost time, with the chudail behind). A lit diya marks the way through.
// A line along each side of these levels (the edge) keeps the car from driving round it all through the fields.
// Plain logic, no Three.js or DOM: the layout draws these poses, the collisions use them, the Node checks too.
// Positions are (s, lateral): metres along the course, and metres left (+) or right (-) of the centre line.
import { poseAt, roadWidthAt } from './course.js';

const ZONE_LENGTH = 70; // metres of road between the two walls that close a detour off at its ends
const GALI_WIDTH = 7; // the tightest turn (car.js minTurnRadius 5) plus the car's width fits a 90° corner
const MOUTH_WIDTH = 10; // a gap in the roadside wall, into or out of a gali (8 was scraped at the corner)
const ROAD_GAP = 0.5; // between the road edge and the roadside wall
const DEAD_GALI_LENGTH = 30; // the wrong gali runs this far...
const YARD_LENGTH = 28; // ...into a yard this long: a U-turn (11 m across) plus the swing back into the gali
export const EDGE = 26; // |lateral| of the edge line's inner face (the ground strips reach a bit past it)
const SAMPLE_STEP = 0.5; // metres between the points a wall is measured along

// What each level builds its walls from: kit, length along the wall and thickness, in metres.
// Khet trees stand close enough (1.6 m, trunk 0.8) that the car (1.7 m wide) cannot pass between them.
const WALL_UNITS = {
  basti: { kit: 'house', length: 6, thickness: 5 },
  khet: { kit: 'peepal', length: 1.6, thickness: 0.8 },
  shamshaan: { kit: 'wall', length: 4, thickness: 0.4 },
};

// at: metres into the level where a detour starts (on a straight stretch: the walls are fitted as on a straight).
// through: the side of the gali that leads on (+1 left, -1 right), mixed so it is never learnt as "always left".
// block: what shuts the road, as [kit, lateral].
const DETOURS = {
  basti: [
    { at: 365, through: 1, block: [['bailgadi', 1.0], ['malba', -1.3]] },
    { at: 505, through: -1, block: [['malba', 1.2], ['malba', -1.2]] },
  ],
  khet: [
    { at: 50, through: -1, block: [['fallenTree', 0]] },
    { at: 310, through: 1, block: [['fallenTree', 0]] },
  ],
  shamshaan: [
    { at: 25, through: -1, block: [['fallenTree', 0]] },
    { at: 175, through: 1, block: [['malba', 1.3], ['malba', -1.3]] },
  ],
};

const DECORATION_EVERY = 3; // shamshaan: a dead tree on every 3rd wall unit

/**
 * Returns { detours, props }. detours: [{ levelId, from, to, blockAt, throughSide, galiLateral, entry, exit }]
 * (entry, exit = [from s, to s] of a mouth: the dead gali's mouth is opposite the entry; galiLateral = |lateral|
 * of a gali's middle).
 * props: [{ kit, poses }] for the walls, edges, blocks and diyas.
 */
export function createDetours(course) {
  const detours = [];
  const props = new Map();
  const add = (kit, pose) => {
    if (!props.has(kit)) props.set(kit, []);
    props.get(kit).push(pose);
  };
  course.levels.forEach((level, levelIndex) => {
    const unit = WALL_UNITS[level.id];
    if (!unit) return;
    const levelFrom = course.levelStarts[levelIndex];
    const levelTo = course.levelStarts[levelIndex + 1] ?? course.length;
    const build = createBuilder(course, unit, add);
    for (const side of [1, -1]) build.along(levelFrom, levelTo, EDGE, side);
    if (levelIndex === 0) build.across(0, 1, -(EDGE + unit.thickness), EDGE + unit.thickness); // behind the start
    for (const plan of DETOURS[level.id]) {
      const detour = buildDetour(course, level.id, levelFrom + plan.at, unit, build, plan.through);
      for (const [kit, lateral] of plan.block) add(kit, onRoad(course, detour.blockAt, lateral));
      for (const s of [detour.entry[0] - 0.5, detour.entry[1] + 0.5]) {
        add('diya', onRoad(course, s, detour.throughSide * (roadWidthAt(course, s) / 2 + ROAD_GAP / 2)));
      }
      detours.push(detour);
    }
    if (unit.kit === 'wall') decorate(props.get('wall'), add);
  });
  return { detours, props: [...props.entries()].map(([kit, poses]) => ({ kit, poses })) };
}

const CLEAR_AFTER = 25; // metres of road kept clear past a detour: no scarecrow waiting just out of the gali

/** True when s is inside a detour or just past it: the usual props stay out of it. */
export function isInDetour(detours, s) {
  return detours.some((detour) => s > detour.from - 2 && s < detour.to + CLEAR_AFTER);
}

function buildDetour(course, levelId, from, unit, build, throughSide) {
  const to = from + ZONE_LENGTH;
  const face = roadWidthAt(course, from) / 2 + ROAD_GAP; // the roadside wall's face
  const back = face + unit.thickness; // the roadside wall's back: a gali starts here
  const outer = back + GALI_WIDTH; // the gali's far wall
  const farEdge = EDGE + unit.thickness;
  // the wall between a zone's end and a mouth: past the end wall's thickness, and at least one whole unit long
  // (a shorter piece still gets a whole unit, which would stick into the mouth)
  const endPiece = Math.max(unit.thickness + 1, unit.length);
  const entry = [from + endPiece, from + endPiece + MOUTH_WIDTH];
  const exit = [to - endPiece - MOUTH_WIDTH, to - endPiece];
  const deadSide = -throughSide;
  for (const side of [1, -1]) {
    // the ends: from the road out to the edge line, so the fields cannot be used to get round
    build.across(from, 1, side * face, side * farEdge);
    build.across(to, -1, side * face, side * farEdge);
  }
  // the way through: in at the entry mouth, along the gali, out at the exit mouth past the block
  build.along(from, entry[0], face, throughSide);
  build.along(entry[1], exit[0], face, throughSide);
  build.along(exit[1], to, face, throughSide);
  build.along(from, to, outer, throughSide);
  // the dead end: in at the same place on the other side, along a gali into a closed yard
  const yardFrom = from + DEAD_GALI_LENGTH;
  const yardTo = yardFrom + YARD_LENGTH;
  build.along(from, entry[0], face, deadSide);
  build.along(entry[1], to, face, deadSide);
  build.along(from, yardFrom, outer, deadSide);
  build.across(yardFrom, -1, deadSide * outer, deadSide * farEdge);
  build.across(yardTo, 1, deadSide * back, deadSide * farEdge);
  return {
    levelId,
    from,
    to,
    blockAt: from + ZONE_LENGTH / 2,
    throughSide,
    galiLateral: back + GALI_WIDTH / 2,
    entry,
    exit,
  };
}

// Puts a level's wall units in lines. Each line is filled exactly from end to end: the first and last units
// stand flush with its ends, the rest evenly between (touching or overlapping, never with a gap).
function createBuilder(course, unit, add) {
  return {
    /** A line along the road between s from and to, its face at |lateral| face, on a side (+1 left, -1 right). */
    along(from, to, face, side) {
      const lateral = side * (face + unit.thickness / 2);
      const samples = measureAlong(course, from, to, lateral);
      for (const distance of unitCentres(samples[samples.length - 1].distance, unit.length)) {
        const s = sAtDistance(samples, distance);
        const pose = poseAt(course, s, lateral);
        add(unit.kit, { x: pose.x, y: 0, z: pose.z, yaw: pose.heading + (side < 0 ? Math.PI : 0), scale: 1 });
      }
    },
    /** A line across the road at s, from one lateral to another; it is thick towards +s (direction 1) or -s. */
    across(s, direction, fromLateral, toLateral) {
      const middleS = s + (direction * unit.thickness) / 2;
      const length = Math.abs(toLateral - fromLateral);
      for (const distance of unitCentres(length, unit.length)) {
        const lateral = fromLateral + Math.sign(toLateral - fromLateral) * distance;
        const pose = poseAt(course, middleS, lateral);
        add(unit.kit, { x: pose.x, y: 0, z: pose.z, yaw: pose.heading + Math.PI / 2, scale: 1 });
      }
    },
  };
}

// distances of the unit centres along a line of a given length
function unitCentres(length, unitLength) {
  if (length <= unitLength) return [length / 2];
  const count = Math.ceil((length - unitLength) / unitLength) + 1;
  const spacing = (length - unitLength) / (count - 1);
  return Array.from({ length: count }, (_, i) => unitLength / 2 + i * spacing);
}

// points along s at a lateral with the distance walked: off the centre line, round a bend, metres of s and
// metres on the ground differ (the outside of a bend is longer), and the units must not leave gaps there
function measureAlong(course, from, to, lateral) {
  const samples = [];
  let distance = 0;
  let previous = null;
  for (let s = from; ; s = Math.min(to, s + SAMPLE_STEP)) {
    const pose = poseAt(course, s, lateral);
    if (previous) distance += Math.hypot(pose.x - previous.x, pose.z - previous.z);
    samples.push({ s, distance });
    previous = pose;
    if (s >= to) return samples;
  }
}

function sAtDistance(samples, distance) {
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    if (distance <= b.distance) return a.s + ((b.s - a.s) * (distance - a.distance)) / (b.distance - a.distance || 1);
  }
  return samples[samples.length - 1].s;
}

function onRoad(course, s, lateral) {
  const pose = poseAt(course, s, lateral);
  return { x: pose.x, y: 0, z: pose.z, yaw: pose.heading, scale: 1 };
}

// the shamshaan's walls get a dead tree standing in them here and there
function decorate(wallPoses, add) {
  wallPoses.forEach((pose, i) => {
    if (i % DECORATION_EVERY === 0) add('deadTree', { ...pose, scale: 0.9 });
  });
}
