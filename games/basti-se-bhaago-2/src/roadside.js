// What stands where beside a road, for both the pictures (dressing.js, signs.js) and the collisions (edges.js).
// Plain logic, no Three.js. "beyond" is metres past the road's edge.

import { createRandom } from './random.js';

export const EDGE_BEYOND = 0.9; // parapet and barrier
export const MILESTONE_BEYOND = 0.45;
export const SIGN_BEYOND = 1.15;
export const HOUSES_BEYOND = 3.1; // the shops' fronts
export const PUMPS = { beyond: 2.9, along: [-1.6, 1.6], pillars: [-3.6, 3.6] }; // metres; along: from the place the course gives
export const STATION = { before: 24, after: 12 }; // metres of road without a house on its side
const FALLS_AWAY = 0.6; // below this share of hill, a side needs something at its edge
const SHARP = 1 / 24; // curvature from which a bend gets signs
const WARN_BEFORE = 32; // metres before a sharp bend

/** Does this kind of edge ('parapet', 'barrier', 'bridge' or 'open') lie here on this side? */
export const hasEdge = (road, s, side, kind) => road.hillAt(s, side) < FALLS_AWAY && road.edgeAt(s) === kind;

/** [{ from, to, turn, warnAt }]: turn + = left; warnAt: where its warning sign stands, on the car's own side. */
export function findSharpBends(road) {
  const bends = [];
  let bend = null;
  for (let s = Math.max(0, road.from); s < road.end; s++) {
    const curvature = road.curvatureAt(s);
    if (Math.abs(curvature) < SHARP) bend = null;
    else if (bend) bend.to = s;
    else bends.push((bend = { from: s, to: s, turn: curvature, warnAt: s - WARN_BEFORE }));
  }
  return bends;
}

const FALLEN = { radius: 0.5, every: 0.7, rootBeyond: 6.5, lean: 1.5 }; // metres

/**
 * A tree fallen across the road. tree: { s, side (where its root is), to (the offset its tip reaches) }. Returns
 * { root: { s, side, beyond }, tip: { s, offset } }: it lies a little aslant.
 */
export const layTree = ({ s, side, to }) => ({ root: { s: s - FALLEN.lean, side, beyond: FALLEN.rootBeyond }, tip: { s, offset: to } });

// what stands on the road: half its width, and the circles that make it solid (metres along, radius)
const WRECK = { halfWidth: 0.85, circles: [-1.4, 0, 1.4], radius: 0.85 };
const CART = { halfWidth: 0.65, circles: [-0.65, 0, 0.65], radius: 0.65 };
/** [{ s, offset, shape }]: the old cars and the handcarts. */
const standing = ({ wrecks = [], carts = [] }) => [...wrecks.map((one) => ({ ...one, shape: WRECK })), ...carts.map((one) => ({ ...one, shape: CART }))];

/**
 * What blocks a part of the road, so that a car must steer round it: [{ s, side, to }]. side: the edge it reaches to
 * (-1 left); to: the offset up to which it lies.
 */
export const findBlocks = (course) => [
  ...(course.fallenTrees ?? []),
  ...standing(course).map(({ s, offset, shape }) => ({ s, side: Math.sign(offset), to: offset - Math.sign(offset) * shape.halfWidth })),
];

const SHOP = { wide: 6.1, gap: 0.12, kinds: 3 }; // metres; share of the places left empty

/**
 * The town's shops: [{ s, side, kind, name, rattles }]. course.town: { from, to, yards: [{ from, to, side }] (no shops there),
 * rattles: [{ from, to }] }. kind: 0 to 2. name: which signboard.
 */
export function findShops({ town, fuel }) {
  if (!town) return [];
  const random = createRandom(23);
  const isIn = (s, { from, to }) => s > from && s < to;
  const isTaken = (s, side) => (fuel && side === fuel.side && s > fuel.pump - STATION.before - SHOP.wide / 2 && s < fuel.pump + STATION.after + SHOP.wide / 2)
    || (town.yards ?? []).some((yard) => yard.side === side && isIn(s, yard));
  const shops = [];
  for (let s = town.from; s < town.to; s += SHOP.wide) {
    for (const side of [-1, 1]) {
      const rattles = (town.rattles ?? []).some((one) => isIn(s, one));
      const [luck, kind, name] = [random(), Math.floor(random() * SHOP.kinds), Math.floor(random() * 100)];
      if (!isTaken(s, side) && (rattles || luck > SHOP.gap)) shops.push({ s, side, kind, name, rattles });
    }
  }
  return shops;
}

/** Where a car can leave the road for the petrol pump. */
export const isForecourt = ({ fuel }, s, side) => !!fuel && side === fuel.side && s > fuel.pump - STATION.before && s < fuel.pump + STATION.after;

/** The single things a car can run into: [{ x, z, radius }]. */
export function findPosts(road, course) {
  const post = (s, beyond, radius, side = -1) => {
    const { x, z } = road.at(s, side * (road.halfWidthAt(s) + beyond));
    return { x, z, radius };
  };
  return [
    ...(course.milestones ?? []).map(({ s }) => post(s, MILESTONE_BEYOND, 0.22)),
    ...findSharpBends(road).map(({ warnAt }) => post(warnAt, SIGN_BEYOND, 0.05)),
    ...(course.fallenTrees ?? []).flatMap((tree) => trunkPosts(road, tree)),
    ...standing(course).flatMap(({ s, offset, shape }) => shape.circles.map((along) => ({ x: road.at(s + along, offset).x, z: road.at(s + along, offset).z, radius: shape.radius }))),
    ...(course.fuel ? [...PUMPS.along, ...PUMPS.pillars].map((along) => post(course.fuel.pump + along, PUMPS.beyond, 0.45, course.fuel.side)) : []),
    ...(course.rocks ?? []).map(({ s, offset, size }) => ({ x: road.at(s, offset).x, z: road.at(s, offset).z, radius: size })),
  ];
}

function trunkPosts(road, tree) {
  const { root, tip } = layTree(tree);
  const from = road.at(root.s, root.side * (road.halfWidthAt(root.s) + root.beyond));
  const to = road.at(tip.s, tip.offset + root.side * FALLEN.radius); // the tip, not the last post's middle, is at the offset
  const count = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / FALLEN.every);
  return Array.from({ length: count + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / count, z: from.z + ((to.z - from.z) * i) / count, radius: FALLEN.radius }));
}
