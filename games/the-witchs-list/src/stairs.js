// A flight of stairs between two walls: a landing, steps, a landing, and a ceiling that follows them down.
import { MathUtils, PlaneGeometry } from 'three';
import { boxes, flats } from './boxes.js';
import { WALL } from './plan.js';
import { doorwaysOf, meshesOf, scaled, SIDES, wallPieces } from './shell.js';
import { middleOf } from './solids.js';

const RISE = 0.2; // metres a step, about
const THICK = 0.4; // of a step, so that nobody looks under it
const STONE = 2; // metres in one picture

/** room: one of ROOMS that has stairs, surfaces: see surfaces.js. Returns a group. */
export function buildStairs(room, surfaces) {
  const { look, height, stairs: { top, foot, low } } = room;
  const [west, east] = room.x;
  const [north, south] = [room.z[0] - WALL / 2, room.z[1] + WALL / 2]; // the landings reach into the doorways

  const walls = Object.entries(SIDES).map(([name, side]) => {
    const isEnd = name === 'north' || name === 'south';
    const [x, z] = side.at(room);
    const pieces = wallPieces(side.long(room), isEnd ? height : height - low, doorwaysOf(room, name));
    const picture = (u, v) => [u / look.repeat, v / look.repeat];
    return flats(pieces, 0, picture).rotateY(MathUtils.degToRad(side.turn)).translate(x, name === 'south' ? 0 : low, z);
  });

  const count = Math.round(-low / RISE);
  const [rise, going] = [-low / count, (top - foot) / count];
  const steps = Array.from({ length: count - 1 }, (_, i) => [west, -(i + 1) * rise - THICK, top - (i + 1) * going, east, -(i + 1) * rise, top - i * going]);
  const landings = [[west, -THICK, top, east, 0, south], [west, low - THICK, north, east, low, foot + going]];

  const [wide, slope] = [east - west, Math.atan2(-low, top - foot)];
  const lid = (long, lean, y, z) => scaled(new PlaneGeometry(wide, long), wide / look.repeat, long / look.repeat).rotateX(Math.PI / 2 - lean).translate(middleOf(room.x), y, z);
  const lids = [
    lid(south - top, 0, height, (south + top) / 2),
    lid(Math.hypot(top - foot, low), slope, height + low / 2, (top + foot) / 2),
    lid(foot - north, 0, height + low, (foot + north) / 2),
  ];
  return meshesOf(new Map([[surfaces.wall(look.paper), [...walls, ...lids]], [surfaces.floor(look.floor), [boxes([...landings, ...steps], STONE)]]]), surfaces);
}
