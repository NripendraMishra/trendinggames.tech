// The ground as meshes: asphalt with painted lines, and on each side the rock face and forest slope, or the drop.
import * as THREE from 'three';
import { COLUMNS, CUT_COLUMNS } from './ground.js';
import { STRETCH } from './stretches.js';
import { layStrip, rowsBetween } from './strips.js';

const ROAD_TEXTURE = 4; // metres
const DASH = { length: 3, every: 7 };
const UNSEEN = 35; // metres inside a tunnel: from there on the hill above it is left out
const JUST = 0.001; // metres: as good as at the same place, but on the other side of a seam
const SIDES = [-1, 1];
const EDGE_LINE = { inset: 0.25, width: 0.12 };

/** textures: { asphalt, asphaltNormal, rock, rockNormal, soil }. stretches: where the meshes go. */
export function addTerrain(road, ground, textures, stretches) {
  const asphalt = new THREE.MeshStandardMaterial({ map: textures.asphalt, normalMap: textures.asphaltNormal, roughness: 0.62 });
  const rock = new THREE.MeshStandardMaterial({ map: textures.rock, normalMap: textures.rockNormal, roughness: 0.9 });
  const soil = new THREE.MeshLambertMaterial({ map: textures.soil }); // far from the headlights a simple material will do
  const paint = new THREE.MeshStandardMaterial({
    map: textures.asphalt, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  paint.color.setRGB(2.6, 2.5, 2.2); // over the dark asphalt texture: worn white

  const everyRow = rowsFrom(road.from, road.end, ground.seams.map((seam) => [seam - JUST, seam]));
  const onLand = rowsFrom(road.from, road.end, [...ground.seams.map((seam) => [seam - JUST, seam]), ...road.bridges.map(({ from, to }) => [from, to])]);
  const lay = (pieces, ...strip) => pieces.forEach((rows) => layStrip(stretches, rows, ...strip));
  const within = (s, offset) => Math.sign(offset) * Math.min(Math.abs(offset), ground.reachAt(s, offset < 0 ? -1 : 1)); // up to the road that leaves this one
  const band = (pieces, columns, wantedAt, height, material) => {
    const offsetAt = (s, c) => within(s, wantedAt(s, c));
    lay(pieces, columns, (s, c) => {
    const offset = offsetAt(s, c);
    const at = road.at(s, offset);
    at.y += height + 0.05 * (1 - (offset / road.halfWidthAt(s)) ** 2); // a road is a little higher in the middle
    return at;
  }, (s, c) => [offsetAt(s, c) / ROAD_TEXTURE, s / ROAD_TEXTURE], () => material);
  };

  band(onLand, 7, (s, c) => (c / 3 - 1) * road.halfWidthAt(s), 0, asphalt);
  for (const side of SIDES) {
    const inner = side < 0 ? EDGE_LINE.inset : EDGE_LINE.inset + EDGE_LINE.width; // columns run left to right
    const outer = side < 0 ? EDGE_LINE.inset - EDGE_LINE.width : EDGE_LINE.inset;
    const insets = side < 0 ? [outer, inner] : [inner, outer];
    band(onLand, 2, (s, c) => side * (road.halfWidthAt(s) - insets[c]), 0.006, paint);
  }
  for (let s = Math.ceil((road.from - road.start) / DASH.every) * DASH.every + road.start; s < road.end - DASH.every; s += DASH.every) {
    if (SIDES.some((side) => ground.reachAt(s, side) < road.halfWidthAt(s)) || road.bridges.some(({ from, to }) => s + DASH.length > from && s < to)) continue;
    band([rowsBetween(s, s + DASH.length)], 2, (_, c) => (c - 0.5) * 0.12, 0.006, paint);
  }

  for (const side of SIDES) {
    const isLeft = side < 0;
    const part = (from, count, textureSize, material) => {
      lay(everyRow, count, (s, c) => ground.column(s, side, from + c), uvAcross(ground, side, from, textureSize), material, isLeft);
    };
    part(0, CUT_COLUMNS, 4.5, (s) => (Math.max(road.forestAt(s + STRETCH / 2), road.townAt(s + STRETCH / 2)) > 0.5 ? soil : rock));
    // bare rock falls into the gorge; the forest grows on the rest
    part(CUT_COLUMNS - 1, COLUMNS - CUT_COLUMNS + 1, 4.5, (s) => {
      if (road.tunnelDepthAt(s + STRETCH / 2) > UNSEEN) return null;
      return road.hillAt(s + STRETCH / 2, side) < 0.1 ? rock : soil;
    });
  }
}

/** Rows in pieces: cut at each gap, [from, to] along the road, and nothing laid in it. */
function rowsFrom(start, end, gaps) {
  const pieces = [];
  let from = start;
  for (const [until, next] of gaps.sort((a, b) => a[0] - b[0])) {
    pieces.push(rowsBetween(from, until));
    from = next;
  }
  return [...pieces, rowsBetween(from, end)];
}

/** Texture coordinates measured over the ground itself, so the texture does not stretch down a cliff. */
function uvAcross(ground, side, from, textureSize) {
  const row = { s: null, across: 0, last: null };
  return (s, c) => {
    const at = ground.column(s, side, from + c);
    if (row.s !== s) Object.assign(row, { s, across: 0, last: at });
    row.across += Math.hypot(at.x - row.last.x, at.y - row.last.y, at.z - row.last.z);
    row.last = at;
    return [s / textureSize, row.across / textureSize];
  };
}
