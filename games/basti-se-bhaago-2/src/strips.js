// Surfaces swept along the road: a row of points across, repeated every metre, cut into the world's stretches.
import * as THREE from 'three';
import { STRETCH } from './stretches.js';

const ROW = 1; // metres between rows

/**
 * rows: the distances s. pointAt(s, c), uvAt(s, c): for each column c. material(s): of the stretch that begins at s, or
 * null for none there. Columns run outwards; isFacingLeft turns the winding.
 */
export function layStrip(stretches, rows, columns, pointAt, uvAt, material, isFacingLeft = false) {
  const strip = sweep(rows, columns, pointAt, uvAt, isFacingLeft);
  for (const { s, at, geometry } of cut(strip, rows, columns)) {
    const look = material(s);
    if (!look) continue;
    const mesh = new THREE.Mesh(geometry, look);
    mesh.receiveShadow = true; // nothing here casts one: the hills' shadows are not worth their cost
    stretches.add(at, mesh);
  }
}

export function rowsBetween(from, to) {
  const count = Math.max(1, Math.round((to - from) / ROW));
  return Array.from({ length: count + 1 }, (_, r) => from + ((to - from) * r) / count);
}

/** One geometry for the whole strip. */
function sweep(rows, columns, pointAt, uvAt, isFacingLeft) {
  const positions = [];
  const uvs = [];
  const index = [];
  rows.forEach((s, r) => {
    for (let c = 0; c < columns; c++) {
      const at = pointAt(s, c);
      positions.push(at.x, at.y, at.z);
      uvs.push(...uvAt(s, c));
      if (r === rows.length - 1 || c === columns - 1) continue;
      const a = r * columns + c;
      const [b, d, e] = [a + 1, a + columns, a + columns + 1];
      if (isFacingLeft) index.push(a, d, b, b, d, e);
      else index.push(a, b, d, b, e, d);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals(); // before cutting, so the light runs smoothly over the cuts
  return geometry;
}

/** Cuts a strip where the stretches meet: [{ s (where the stretch begins), at (where the piece does), geometry }]. */
function cut(strip, rows, columns) {
  const pieces = [];
  let first = 0;
  while (first < rows.length - 1) {
    const stretch = Math.floor(rows[first] / STRETCH);
    let last = first + 1;
    while (last < rows.length - 1 && Math.floor(rows[last] / STRETCH) === stretch) last++;
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(strip.attributes)) {
      const size = attribute.itemSize;
      const part = attribute.array.slice(first * columns * size, (last + 1) * columns * size);
      geometry.setAttribute(name, new THREE.BufferAttribute(part, size));
    }
    const perRow = (columns - 1) * 6;
    geometry.setIndex(Array.from(strip.index.array.slice(first * perRow, last * perRow), (i) => i - first * columns));
    pieces.push({ s: stretch * STRETCH, at: rows[first], geometry });
    first = last;
  }
  return pieces;
}
