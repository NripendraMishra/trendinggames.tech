// Plain shapes for walls and woodwork, many of them in one geometry.
import { BufferGeometry, Float32BufferAttribute } from 'three';

function geometryOf(positions, normals, uvs, indices) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

const SIDES = [0, 1, 2].flatMap((flat) => [-1, 1].map((sign) => ({ flat, sign, u: (flat + 1) % 3, v: (flat + 2) % 3 })));

/** list: [x0, y0, z0, x1, y1, z1] for every box. The grain of the wood follows its longest side; tile: metres for one picture. */
export function boxes(list, tile = 1.6) {
  const [positions, normals, uvs, indices] = [[], [], [], []];
  list.forEach(([x0, y0, z0, x1, y1, z1], n) => {
    const [low, high] = [[Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)]];
    const size = high.map((value, axis) => value - low[axis]);
    const grain = size.indexOf(Math.max(...size));
    for (const { flat, sign, u, v } of SIDES) {
      const first = positions.length / 3;
      const along = grain === flat ? u : grain;
      const across = 3 - flat - along;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const point = [];
        point[flat] = sign > 0 ? high[flat] : low[flat];
        point[u] = a ? high[u] : low[u];
        point[v] = b ? high[v] : low[v];
        positions.push(...point);
        normals.push(...[0, 1, 2].map((axis) => (axis === flat ? sign : 0)));
        uvs.push(point[across] / tile + n * 0.137, point[along] / tile + n * 0.071);
      }
      indices.push(...(sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => first + i));
    }
  });
  return geometryOf(positions, normals, uvs, indices);
}

/** Flat pieces that look along z: [x0, y0, x1, y1] each, at one depth. uv(x, y): the place in the picture. */
export function flats(list, z, uv) {
  const [positions, normals, uvs, indices] = [[], [], [], []];
  for (const [x0, y0, x1, y1] of list) {
    const first = positions.length / 3;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      positions.push(x, y, z);
      normals.push(0, 0, 1);
      uvs.push(...uv(x, y));
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return geometryOf(positions, normals, uvs, indices);
}

/** A curtain that falls from the height top, between x0 and x1; tied back towards its outer side: -1 is x0, 1 is x1. */
export function curtain(x0, x1, top, folds, tie, z) {
  const [columns, rows] = [folds * 8, 26];
  const low = 0.05;
  const [positions, uvs, indices] = [[], [], []];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const y = top + (low - top) * v;
    const narrow = 1 - 0.62 * Math.exp(-(((y - 1.12) / 0.42) ** 2));
    const outer = tie < 0 ? x0 : x1;
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const depth = 0.045 * (1 + 0.25 * Math.sin(i * 0.9)) * (0.55 + 0.45 * v) * (narrow < 0.7 ? 0.7 : 1);
      positions.push(outer + (x0 + (x1 - x0) * u - outer) * narrow, y, z + depth * Math.sin(u * folds * 2 * Math.PI + 0.5 * Math.sin(v * 3)));
      uvs.push(u, v);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const a = j * (columns + 1) + i;
    indices.push(a, a + columns + 1, a + columns + 2, a, a + columns + 2, a + 1);
  }
  const geometry = geometryOf(positions, positions.map(() => 0), uvs, indices);
  geometry.computeVertexNormals();
  return geometry;
}
