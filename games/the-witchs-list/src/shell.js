// A room without its furniture: walls, floor, ceiling, woodwork, windows, curtains, carpet. Built from the plan, so that what
// one sees and what one bumps into can never differ.
import { BufferGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxes, curtain, flats } from './boxes.js';
import { DOORWAY, MAIN_DOOR, PASSAGES, WALL } from './plan.js';
import { middleOf } from './solids.js';

const OUT = 0.025; // metres the wood stands out from the wall
const PLANKS = 1.6; // metres of the ceiling in one picture
const TRIM = 0.13; // the width of the frame round a hole
const SLIPS = 0.08; // so far the panels go in behind the frame of the main door
const ROOF = { picture: 'weathered_planks', repeat: 2, tie: 2.75 }; // repeat: metres in one picture; tie: the height of the beams across
const ARCH_STEPS = 16;
const REVEAL = 0.22; // how deep a window sits
const GARDEN = { away: 2.6, aside: 2.4, low: -0.9, high: 5.2 }; // the picture behind a window
const MOON = { from: 0.45, long: 2.2, lean: 0.55, y: 0.02 }; // its light on the floor, from the wall into the room

// Every wall is built as if one stood in the room and looked at it: x to the right, y up, z towards the room.
// turn: of that wall about y, at: where its left end is.
export const SIDES = {
  north: { turn: 0, at: ({ x, z }) => [x[0], z[0]], long: ({ x }) => x[1] - x[0], along: ({ x }, at) => at - x[0] },
  east: { turn: -90, at: ({ x, z }) => [x[1], z[0]], long: ({ z }) => z[1] - z[0], along: ({ z }, at) => at - z[0] },
  south: { turn: 180, at: ({ x, z }) => [x[1], z[1]], long: ({ x }) => x[1] - x[0], along: ({ x }, at) => x[1] - at },
  west: { turn: 90, at: ({ x, z }) => [x[0], z[1]], long: ({ z }) => z[1] - z[0], along: ({ z }, at) => z[1] - at },
};

/** The doorways in one side of a room, as holes for wallPieces(). base: how high the foot of that wall lies in the house. */
export function doorwaysOf(room, side, base = room.floor ?? 0) {
  const isLying = side === 'north' || side === 'south';
  const edge = isLying ? room.z[side === 'south' ? 1 : 0] : room.x[side === 'east' ? 1 : 0];
  return PASSAGES.filter(({ rooms, across, x, z }) => rooms.includes(room.id) && across === (isLying ? 'z' : 'x') && Math.abs((isLying ? z : x) - edge) < WALL)
    .map(({ x, z, floor = 0 }) => ({ at: SIDES[side].along(room, isLying ? x : z), bottom: floor - base }))
    .map(({ at, bottom }) => ({ from: at - DOORWAY.width / 2, to: at + DOORWAY.width / 2, bottom, top: bottom + DOORWAY.height }));
}

/** The main door, as the narrow holes that make up its round top. Their steps are hidden behind the frame. */
function archIn(room, side) {
  if (room.id !== MAIN_DOOR.room || side !== MAIN_DOOR.side) return [];
  const { x, width, arch } = MAIN_DOOR;
  const wide = width / ARCH_STEPS;
  const start = SIDES[side].along(room, x) - width / 2;
  return Array.from({ length: ARCH_STEPS }, (_, i) => ({ from: start + i * wide, to: start + (i + 1) * wide, bottom: 0, top: arch.height + Math.sqrt(arch.radius ** 2 - ((i + 0.5) * wide - width / 2) ** 2) }));
}

/** What is left of a wall round its holes. holes: [{ from, to, bottom, top }], side by side. */
export function wallPieces(long, height, holes) {
  const pieces = [];
  let at = 0;
  for (const { from, to, bottom, top } of [...holes].sort((a, b) => a.from - b.from)) {
    pieces.push([at, 0, from, height], [from, top, to, height]);
    if (bottom > 0) pieces.push([from, 0, to, bottom]);
    at = to;
  }
  pieces.push([at, 0, long, height]);
  return pieces;
}

/** The parts of a wall's foot that no door cuts out. */
function spansBeside(long, doorways) {
  const edges = [0, ...doorways.sort((a, b) => a.from - b.from).flatMap(({ from, to }) => [from - TRIM, to + TRIM]), long];
  return edges.flatMap((edge, i) => (i % 2 ? [] : [[edge, edges[i + 1]]]));
}

function panels([from, to], height) {
  if (!height) return [[from, 0, 0, to, 0.12, 0.02]];
  const posts = Math.max(1, Math.round((to - from) / 0.55));
  const list = [[from, 0, 0, to, height, OUT], [from, height, 0, to, height + 0.055, OUT + 0.035], [from, 0, 0, to, 0.17, OUT + 0.02],
    [from, height - 0.1, 0, to, height, OUT + 0.018], [from, 0.17, 0, to, 0.27, OUT + 0.018]];
  for (let i = 0; i <= posts; i++) {
    const x = from + ((to - from) * i) / posts;
    list.push([Math.max(from, x - 0.045), 0.17, 0, Math.min(to, x + 0.045), height, OUT + 0.018]);
  }
  return list;
}

function windowWood({ from, to, bottom, top }) {
  const list = [
    [from - 0.02, bottom, -REVEAL, from, top, 0], [to, bottom, -REVEAL, to + 0.02, top, 0], [from, top, -REVEAL, to, top + 0.02, 0],
    [from - TRIM, bottom - 0.02, 0, from, top + TRIM, 0.05], [to, bottom - 0.02, 0, to + TRIM, top + TRIM, 0.05], [from, top, 0, to, top + TRIM, 0.05],
    [from - TRIM - 0.04, bottom - 0.07, -REVEAL, to + TRIM + 0.04, bottom - 0.015, 0.12],
  ];
  const [near, far] = [-REVEAL * 0.55, -REVEAL * 0.55 - 0.045];
  const middle = (from + to) / 2;
  list.push([from, bottom, far, from + 0.06, top, near], [to - 0.06, bottom, far, to, top, near], [from, bottom, far, to, bottom + 0.07, near],
    [from, top - 0.06, far, to, top, near], [middle - 0.03, bottom, far, middle + 0.03, top, near]);
  for (const share of [0.25, 0.5, 0.75]) {
    const y = bottom + (top - bottom) * share;
    list.push([from, y - 0.015, far + 0.01, to, y + 0.015, near - 0.01]);
  }
  return list;
}

/** The moon's picture on the floor, leaning to one side; seen from above. */
function moonPatch({ from, to }) {
  const geometry = new BufferGeometry();
  const [near, far] = [MOON.from, MOON.from + MOON.long];
  geometry.setAttribute('position', new Float32BufferAttribute([from, MOON.y, near, to, MOON.y, near, to + MOON.lean, MOON.y, far, from + MOON.lean, MOON.y, far], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 2, 1, 0, 3, 2]);
  return geometry;
}

/** The roof of a room with eaves: two slopes that meet over its middle, the rafters under them and beams across. Returns { boards, beams }: lists of geometries. */
function buildRoof({ x: [west, east], z: [north, south], height, eaves, look }) {
  const [middle, half, deep] = [(west + east) / 2, (east - west) / 2, south - north];
  const [slope, long] = [Math.atan2(height - eaves, half), Math.hypot(height - eaves, half)];
  const at = look.beams.map((beam) => beam - deep / 2);
  const reach = (height - ROOF.tie) / Math.tan(slope);
  const lean = (geometry, side) => geometry.rotateZ(-side * slope).translate(middle + (side * half) / 2, (height + eaves) / 2, (north + south) / 2);
  return {
    boards: [-1, 1].map((side) => lean(scaled(new PlaneGeometry(long, deep), long / ROOF.repeat, deep / ROOF.repeat).rotateX(Math.PI / 2), side)),
    beams: [
      ...[-1, 1].map((side) => lean(boxes(at.map((z) => [-long / 2, -0.13, z - 0.05, long / 2, 0, z + 0.05])), side)),
      boxes([[-0.06, height - 0.25, -deep / 2, 0.06, height, deep / 2], ...at.filter((_, i) => i % 2).map((z) => [-reach, ROOF.tie - 0.14, z - 0.13, reach, ROOF.tie, z - 0.05])]).translate(middle, 0, (north + south) / 2),
    ],
  };
}

/** room: one of ROOMS, surfaces: see surfaces.js. Returns a group, one mesh for every material. */
export function buildShell(room, surfaces) {
  const { look, height } = room;
  const shapes = new Map(); // material: geometries
  const add = (material, geometry) => shapes.set(material, [...(shapes.get(material) ?? []), geometry]);

  for (const [name, side] of Object.entries(SIDES)) {
    const long = side.long(room);
    const [x, z] = side.at(room);
    const put = (material, geometry) => add(material, geometry.rotateY(MathUtils.degToRad(side.turn)).translate(x, 0, z));
    const doorways = doorwaysOf(room, name);
    const windows = room.windows.filter((one) => one.side === name).map((one) => {
      const middle = side.along(room, one.at);
      return { ...one, from: middle - one.width / 2, to: middle + one.width / 2 };
    });
    put(surfaces.wall(look.paper), flats(wallPieces(long, height, [...windows, ...doorways, ...archIn(room, name)]), 0, (u, v) => [u / look.repeat, v / look.repeat]));

    const mainDoor = archIn(room, name);
    const wood = [...spansBeside(long, mainDoor.length ? [...doorways, { from: mainDoor[0].from + SLIPS, to: mainDoor.at(-1).to - SLIPS }] : doorways).flatMap((span) => panels(span, look.panels)), ...windows.flatMap(windowWood)];
    if (look.panels) wood.push([0, height - 0.13, 0, long, height, 0.1]);
    put(surfaces.wood, boxes(wood));
    for (const one of windows) {
      const { from, to, top } = one;
      const wide = to - from + 2 * GARDEN.aside;
      put(surfaces.garden, flats([[from - GARDEN.aside, GARDEN.low, to + GARDEN.aside, GARDEN.high]], -GARDEN.away, (u, v) => [(u - from + GARDEN.aside) / wide, (v - GARDEN.low) / (GARDEN.high - GARDEN.low)]));
      if (one.isMoonlit) put(surfaces.moonlight, moonPatch(one));
      if (look.curtain === undefined) continue;
      put(surfaces.cloth(look.curtain), curtain(from - 0.34, from + 0.36, top + 0.27, 7, -1, 0.16));
      put(surfaces.cloth(look.curtain), curtain(to - 0.36, to + 0.34, top + 0.27, 7, 1, 0.16));
      put(surfaces.brass, boxes([[from - 0.47, top + 0.275, 0.145, to + 0.47, top + 0.305, 0.175]]));
    }
  }

  const [wide, deep] = [room.x[1] - room.x[0], room.z[1] - room.z[0]];
  const [x, z] = [middleOf(room.x), middleOf(room.z)];
  const lying = (geometry, y) => geometry.rotateX(-Math.PI / 2).translate(x, y, z);
  add(surfaces.floor(look.floor), lying(scaled(new PlaneGeometry(wide + WALL, deep + WALL), (wide + WALL) / 2, (deep + WALL) / 2), 0));
  if (room.eaves) {
    const { boards, beams } = buildRoof(room);
    for (const geometry of boards) add(surfaces.wall(ROOF.picture), geometry);
    for (const geometry of beams) add(surfaces.wood, geometry);
  } else {
    const ceiling = scaled(new PlaneGeometry(wide, deep), wide / PLANKS, deep / PLANKS);
    add(look.hasPlanks ? surfaces.wood : surfaces.ceiling, ceiling.rotateX(Math.PI / 2).translate(x, height, z));
    if (look.beams) add(surfaces.wood, boxes(look.beams.map((at) => [room.x[0], height - 0.17, room.z[0] + at - 0.09, room.x[1], height, room.z[0] + at + 0.09])));
  }
  if (look.carpet) {
    const { picture, turn = 0, width, depth, times = 1 } = look.carpet;
    const flat = scaled(turn ? new PlaneGeometry(depth, width) : new PlaneGeometry(width, depth), 1, times);
    add(surfaces.carpet(picture), flat.rotateX(-Math.PI / 2).rotateY(MathUtils.degToRad(turn)).translate(look.carpet.x, 0.012, look.carpet.z));
  }

  return meshesOf(shapes, surfaces);
}

/** shapes: Map of a material to its geometries. */
export function meshesOf(shapes, surfaces) {
  const shell = new Group();
  for (const [material, geometries] of shapes) {
    const mesh = new Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = mesh.receiveShadow = material !== surfaces.garden && material !== surfaces.moonlight;
    if (material === surfaces.moonlight) mesh.renderOrder = 1;
    shell.add(mesh);
  }
  return shell;
}

/** Repeats the picture on a flat so many times. */
export function scaled(geometry, across, along) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * across, uv.getY(i) * along);
  return geometry;
}
