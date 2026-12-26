// A flight of stairs between two walls: a landing, steps, a landing, and a ceiling that follows them down.
import { BufferGeometry, Float32BufferAttribute, MathUtils, PlaneGeometry } from 'three';
import { boxes, flats } from './boxes.js';
import { RUNNER } from './floors.js';
import { WALL } from './plan.js';
import { doorwaysOf, meshesOf, scaled, SIDES, wallPieces } from './shell.js';
import { middleOf } from './solids.js';

const RISE = 0.2; // metres a step, about
const THICK = 0.4; // of a step, so that nobody looks under it
const FLOOR = 2; // metres in one picture
const CARPET = { wide: RUNNER, long: 2.1, over: 0.012 }; // metres; long: of one picture, over: the steps
const RAIL = { height: 0.92, out: 0.05, wide: 0.05, thick: 0.065 };

/** A strip of cloth over the steps. path: [y, z] from its top to its foot. */
function carpetOver(path, west, east) {
  const [positions, uvs] = [[], []];
  let long = 0;
  path.slice(1).forEach(([y, z], i) => {
    const [y0, z0] = path[i];
    const next = long + Math.hypot(y - y0, z - z0) / CARPET.long;
    for (const [x, atEnd] of [[west, 1], [east, 0], [east, 1], [west, 1], [west, 0], [east, 0]]) {
      positions.push(x, atEnd ? y : y0, atEnd ? z : z0);
      uvs.push(x === west ? 0 : 1, atEnd ? next : long);
    }
    long = next;
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** room: one of ROOMS that has stairs, surfaces: see surfaces.js. Returns a group; 0 is the height of the upper landing. */
export function buildStairs(room, surfaces) {
  const { look, height, floor = 0, stairs: { top, foot, low } } = room;
  const [west, east] = room.x;
  const [north, south] = [room.z[0] - WALL / 2, room.z[1] + WALL / 2]; // the landings reach into the doorways

  const walls = Object.entries(SIDES).map(([name, side]) => {
    const isEnd = name === 'north' || name === 'south';
    const [x, z] = side.at(room);
    const base = name === 'south' ? 0 : low;
    const pieces = wallPieces(side.long(room), isEnd ? height : height - low, doorwaysOf(room, name, floor + base));
    const picture = (u, v) => [u / look.repeat, v / look.repeat];
    return flats(pieces, 0, picture).rotateY(MathUtils.degToRad(side.turn)).translate(x, base, z);
  });

  const count = Math.round(-low / RISE);
  const [rise, going] = [-low / count, (top - foot) / count];
  const steps = Array.from({ length: count - 1 }, (_, i) => [west, -(i + 1) * rise - THICK, top - (i + 1) * going, east, -(i + 1) * rise, top - i * going]);
  const [left, right] = [west - WALL / 2, east + WALL / 2];
  const landings = [[left, -THICK, top, right, 0, south], [left, low - THICK, north, right, low, foot + going]];

  const [wide, slope, long] = [east - west, Math.atan2(-low, top - foot), Math.hypot(top - foot, low)];
  const middle = middleOf(room.x);
  const lid = (deep, lean, y, z) => scaled(new PlaneGeometry(wide, deep), wide / look.repeat, deep / look.repeat).rotateX(Math.PI / 2 - lean).translate(middle, y, z);
  const lids = [
    lid(south - top, 0, height, (south + top) / 2),
    lid(long, slope, height + low / 2, (top + foot) / 2),
    lid(foot - north, 0, height + low, (foot + north) / 2),
  ];
  const paper = surfaces.wall(look.paper);
  const shapes = new Map([[paper, look.isVaulted ? [...walls, ...lids] : walls], [surfaces.floor(look.floor), [boxes([...landings, ...steps], FLOOR)]]]);
  if (!look.isVaulted) shapes.set(surfaces.ceiling, lids);
  if (look.carpet) {
    const path = Array.from({ length: count }, (_, i) => [[-i * rise + CARPET.over, top - i * going - CARPET.over], [-(i + 1) * rise + CARPET.over, top - i * going - CARPET.over]]).flat();
    shapes.set(surfaces.carpet(look.carpet), [carpetOver([[CARPET.over, room.z[1]], ...path, [low + CARPET.over, room.z[0]]], middle - CARPET.wide / 2, middle + CARPET.wide / 2)]);
    const rails = [west + RAIL.out, east - RAIL.out - RAIL.wide].map((x) => [x, -RAIL.thick / 2, -long / 2, x + RAIL.wide, RAIL.thick / 2, long / 2]);
    shapes.set(surfaces.wood, [boxes(rails).rotateX(-slope).translate(0, low / 2 + RAIL.height, (top + foot) / 2)]);
  }
  return meshesOf(shapes, surfaces);
}
