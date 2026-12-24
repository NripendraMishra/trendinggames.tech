// Makes the models of public/models quick to download and to draw. The last step after Blender and shrink_pictures.py:
// 1. the parts of a thing that are of the same material become one part (a doll is drawn 7 times, not 43 times),
// 2. triangles go that nobody can see: no surface moves by more than MOST_MOVED,
// 3. the numbers are packed (EXT_meshopt_compression); the game unpacks them while loading.
// Files that are packed already are left alone. Usage: node shrink_models.mjs <folder of the npm package meshoptimizer>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as ROOMS from '../src/rooms/index.js';

const bring = (file) => import(pathToFileURL(join(resolve(process.argv[2]), file)));
const { MeshoptEncoder } = await bring('meshopt_encoder.js');
const { MeshoptSimplifier } = await bring('meshopt_simplifier.js');
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const MODELS = new URL('../public/models/', import.meta.url);
const LEAVES = new Set(Object.values(ROOMS).flatMap(({ leaves }) => Object.keys(leaves))); // they turn on their hinges, so they stay parts of their own
const PACKING = 'EXT_meshopt_compression';
const MOST_MOVED = 0.0005; // metres: a point of a full HD picture is 1.5 mm wide on the nearest thing
const WORTH = { NORMAL: 0.004, TEXCOORD_0: 0.3 }; // metres: what a turned normal, or a slipped picture, counts as
const BITS = { POSITION: 15, NORMAL: 9, TEXCOORD_0: 15, COLOR_0: 9 }; // kept of each number: 15 of them is a tenth of a millimetre on a person
const UNUSED = ['TEXCOORD_1', 'COLOR_1']; // by any material here
const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const ARRAYS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const [SHORT, INT, FLOAT] = [5123, 5125, 5126];
const UNTOUCHED = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

for (const name of readdirSync(MODELS).filter((file) => file.endsWith('.glb'))) {
  const file = new URL(name, MODELS);
  const before = readFileSync(file);
  if (jsonOf(before).extensionsUsed?.includes(PACKING)) continue;
  const model = read(before);
  const isOfThings = name.endsWith('-props.glb'); // in a room the game asks for parts of parts, and her face moves
  const counts = shrink(model, isOfThings);
  const after = write(model);
  writeFileSync(file, after);
  console.log(`${name}: ${before.length >> 10} -> ${after.length >> 10} KB, parts ${counts.partsBefore} -> ${counts.parts}, triangles ${counts.trianglesBefore} -> ${counts.triangles}`);
}

// ---- the file

function jsonOf(glb) {
  return JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
}

function read(glb) {
  const gltf = jsonOf(glb);
  const all = glb.subarray(28 + glb.readUInt32LE(12));
  const viewOf = (number) => {
    const { byteOffset = 0, byteLength } = gltf.bufferViews[number];
    return new Uint8Array(all.subarray(byteOffset, byteOffset + byteLength)); // a copy, so that it is aligned
  };

  function numbersOf(number) {
    const { bufferView, byteOffset = 0, componentType, type, count, sparse } = gltf.accessors[number];
    const length = count * PARTS[type];
    const numbers = bufferView === undefined ? new ARRAYS[componentType](length) : new ARRAYS[componentType](viewOf(bufferView).buffer, byteOffset, length).slice();
    if (sparse) {
      const places = new ARRAYS[sparse.indices.componentType](viewOf(sparse.indices.bufferView).buffer, sparse.indices.byteOffset ?? 0, sparse.count);
      const values = new ARRAYS[componentType](viewOf(sparse.values.bufferView).buffer, sparse.values.byteOffset ?? 0, sparse.count * PARTS[type]);
      places.forEach((place, i) => numbers.set(values.subarray(i * PARTS[type], (i + 1) * PARTS[type]), place * PARTS[type]));
    }
    return numbers;
  }

  const partOf = ({ indices, attributes, targets = [], material }) => ({
    material,
    indices: Uint32Array.from(numbersOf(indices)),
    numbers: readAll(attributes),
    targets: targets.map(readAll),
  });
  function readAll(attributes) {
    return Object.fromEntries(Object.entries(attributes).filter(([kind]) => !UNUSED.includes(kind)).map(([kind, number]) => {
      if (gltf.accessors[number].componentType !== FLOAT) throw new Error(`${kind} is not made of floats`);
      return [kind, { size: PARTS[gltf.accessors[number].type], values: numbersOf(number) }];
    }));
  }
  const meshes = gltf.meshes.map(({ primitives, ...rest }) => ({ ...rest, parts: primitives.map(partOf) }));
  const pictures = gltf.images?.map(({ bufferView }) => viewOf(bufferView)) ?? [];
  return { gltf, meshes, pictures };
}

function write({ gltf, meshes, pictures }) {
  const chunks = [];
  const [views, accessors] = [[], []];
  let length = 0;
  let unpackedLength = 0;

  function addBytes(bytes) {
    const at = length;
    chunks.push(bytes, new Uint8Array(padded(bytes.length) - bytes.length));
    length += padded(bytes.length);
    return at;
  }

  function addNumbers(values, type, mode, bits, target) {
    const size = values.BYTES_PER_ELEMENT * PARTS[type];
    const count = values.length / PARTS[type];
    const plain = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
    const source = bits ? MeshoptEncoder.encodeFilterExp(values, count, size, bits) : plain;
    const bytes = MeshoptEncoder.encodeGltfBuffer(source, count, size, mode);
    const packing = { buffer: 0, byteOffset: addBytes(bytes), byteLength: bytes.length, byteStride: size, count, mode, ...(bits ? { filter: 'EXPONENTIAL' } : {}) };
    views.push({ buffer: 1, byteOffset: unpackedLength, byteLength: count * size, ...(target ? { target } : {}), extensions: { [PACKING]: packing } });
    unpackedLength += padded(count * size);
    const componentType = { 2: SHORT, 4: bits ? FLOAT : INT }[values.BYTES_PER_ELEMENT];
    return accessors.push({ bufferView: views.length - 1, componentType, count, type }) - 1;
  }

  function addAll(numbers) {
    return Object.fromEntries(Object.entries(numbers).map(([kind, { size, values }]) => {
      const number = addNumbers(values, ['SCALAR', 'VEC2', 'VEC3', 'VEC4'][size - 1], 'ATTRIBUTES', BITS[kind], 34962);
      if (kind === 'POSITION') Object.assign(accessors[number], extentOf(values));
      return [kind, number];
    }));
  }

  gltf.images?.forEach((image, i) => {
    views.push({ buffer: 0, byteOffset: addBytes(pictures[i]), byteLength: pictures[i].length });
    image.bufferView = views.length - 1;
  });
  gltf.meshes = meshes.map(({ parts, ...rest }) => ({
    ...rest,
    primitives: parts.map(({ material, indices, numbers, targets }) => ({
      attributes: addAll(numbers),
      indices: addNumbers(numbers.POSITION.values.length / 3 < 65536 ? Uint16Array.from(indices) : indices, 'SCALAR', 'TRIANGLES', undefined, 34963),
      material,
      ...(targets.length ? { targets: targets.map(addAll) } : {}),
    })),
  }));
  gltf.bufferViews = views;
  gltf.accessors = accessors;
  gltf.buffers = [{ byteLength: length }, { byteLength: unpackedLength, extensions: { [PACKING]: { fallback: true } } }];
  for (const list of ['extensionsUsed', 'extensionsRequired']) gltf[list] = [...(gltf[list] ?? []), PACKING];
  return glbOf(gltf, Buffer.concat(chunks));
}

function extentOf(positions) {
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  positions.forEach((value, i) => {
    min[i % 3] = Math.min(min[i % 3], value);
    max[i % 3] = Math.max(max[i % 3], value);
  });
  return { min, max };
}

function padded(length) {
  return Math.ceil(length / 4) * 4;
}

function glbOf(gltf, data) {
  const text = Buffer.from(JSON.stringify(gltf));
  const json = Buffer.concat([text, Buffer.alloc(padded(text.length) - text.length, ' ')]);
  const header = (...numbers) => Buffer.from(Uint32Array.from(numbers).buffer);
  const [GLTF, JSON_CHUNK, DATA_CHUNK] = [0x46546c67, 0x4e4f534a, 0x004e4942];
  return Buffer.concat([header(GLTF, 2, 28 + json.length + data.length), header(json.length, JSON_CHUNK), json, header(data.length, DATA_CHUNK), data]);
}

// ---- what is in it

/** isOfThings: every node at the top is one thing, whose inner parts nobody asks for but the leaves. */
function shrink(model, isOfThings) {
  const { gltf, meshes } = model;
  const count = () => {
    const parts = gltf.nodes.flatMap(({ mesh }) => model.meshes[mesh]?.parts ?? []);
    return [parts.length, parts.reduce((sum, { indices }) => sum + indices.length / 3, 0)];
  };
  const [partsBefore, trianglesBefore] = count();
  const nodes = [];
  const newMeshes = [];

  const isLeaf = (number) => LEAVES.has(gltf.nodes[number].name);
  function take(number) {
    const { children = [], mesh, ...node } = gltf.nodes[number];
    const place = nodes.push(node) - 1;
    const parts = isOfThings ? partsUnder(number, UNTOUCHED) : meshes[mesh]?.parts ?? [];
    if (parts.length) {
      const { parts: _, ...rest } = meshes[mesh] ?? { name: node.name };
      node.mesh = newMeshes.push({ ...rest, parts: joined(parts).map((part) => tidied(isOfThings ? thinned(part) : part)) }) - 1;
    }
    const kept = isOfThings ? children.filter(isLeaf) : children;
    if (kept.length) node.children = kept.map(take);
    return place;
  }

  /** All but the leaves. */
  function partsUnder(number, toThing) {
    const { mesh, children = [] } = gltf.nodes[number];
    const own = (meshes[mesh]?.parts ?? []).map((part) => moved(part, toThing));
    return [...own, ...children.filter((child) => !isLeaf(child)).flatMap((child) => partsUnder(child, times(toThing, matrixOf(gltf.nodes[child]))))];
  }

  for (const scene of gltf.scenes) scene.nodes = scene.nodes.map(take);
  if ([...LEAVES].some((leaf) => gltf.nodes.some(({ name }) => name === leaf) !== nodes.some(({ name }) => name === leaf))) throw new Error('a leaf hangs on a part that is gone');
  gltf.nodes = nodes;
  model.meshes = newMeshes;
  const [parts, triangles] = count();
  return { partsBefore, trianglesBefore, parts, triangles };
}

/** Makes one part of all those that are drawn alike. */
function joined(parts) {
  const lacksColour = ({ numbers }) => numbers.COLOR_0?.values.every((value) => value === 1);
  for (const part of parts) if (lacksColour(part)) delete part.numbers.COLOR_0;
  const alike = Map.groupBy(parts, ({ material, numbers, targets }) => [material, ...Object.keys(numbers), targets.length].join());
  return [...alike.values()].map((group) => {
    const starts = [];
    group.reduce((start, { numbers }) => { starts.push(start); return start + numbers.POSITION.values.length / 3; }, 0);
    const collect = (choose) => Object.fromEntries(Object.entries(choose(group[0])).map(([kind, { size }]) => [kind, { size, values: Float32Array.from(group.flatMap((part) => [...choose(part)[kind].values])) }]));
    return {
      material: group[0].material,
      indices: Uint32Array.from(group.flatMap(({ indices }, i) => [...indices].map((index) => index + starts[i]))),
      numbers: collect(({ numbers }) => numbers),
      targets: group[0].targets.map((_, i) => collect(({ targets }) => targets[i])),
    };
  });
}

function thinned(part) {
  const { indices, numbers } = part;
  const kinds = Object.keys(WORTH).filter((kind) => numbers[kind]);
  const width = kinds.reduce((sum, kind) => sum + numbers[kind].size, 0);
  const count = numbers.POSITION.values.length / 3;
  const looks = new Float32Array(count * width);
  let column = 0;
  for (const kind of kinds) {
    const { size, values } = numbers[kind];
    values.forEach((value, i) => (looks[Math.floor(i / size) * width + column + (i % size)] = value));
    column += size;
  }
  const worths = kinds.flatMap((kind) => Array(numbers[kind].size).fill(WORTH[kind]));
  const [fewer] = MeshoptSimplifier.simplifyWithAttributes(indices, numbers.POSITION.values, 3, looks, width, worths, null, 0, MOST_MOVED, ['LockBorder', 'ErrorAbsolute']);
  return { ...part, indices: fewer };
}

/** Neighbours next to each other are quicker to draw and pack better; points that no triangle uses go. */
function tidied({ material, indices, numbers, targets }) {
  const order = indices.slice();
  const [newPlaces, count] = MeshoptEncoder.reorderMesh(order, true, true);
  const sort = (all) => Object.fromEntries(Object.entries(all).map(([kind, { size, values }]) => {
    const sorted = new Float32Array(count * size);
    newPlaces.forEach((to, from) => {
      if (to < count) sorted.set(values.subarray(from * size, (from + 1) * size), to * size);
    });
    return [kind, { size, values: sorted }];
  }));
  return { material, indices: order, numbers: sort(numbers), targets: targets.map(sort) };
}

// ---- places. A matrix is a list of 16 numbers, column by column.

function matrixOf({ matrix, translation: [x, y, z] = [0, 0, 0], rotation: [i, j, k, w] = [0, 0, 0, 1], scale: [sx, sy, sz] = [1, 1, 1] }) {
  if (matrix) return matrix;
  return [
    (1 - 2 * (j * j + k * k)) * sx, 2 * (i * j + k * w) * sx, 2 * (i * k - j * w) * sx, 0,
    2 * (i * j - k * w) * sy, (1 - 2 * (i * i + k * k)) * sy, 2 * (j * k + i * w) * sy, 0,
    2 * (i * k + j * w) * sz, 2 * (j * k - i * w) * sz, (1 - 2 * (i * i + j * j)) * sz, 0,
    x, y, z, 1,
  ];
}

function times(a, b) {
  return Array.from({ length: 16 }, (_, n) => [0, 1, 2, 3].reduce((sum, i) => sum + a[i * 4 + (n % 4)] * b[Math.floor(n / 4) * 4 + i], 0));
}

function moved(part, m) {
  if (m === UNTOUCHED) return part;
  if (part.targets.length) throw new Error('a part that changes its shape cannot be moved');
  const [a, b, c] = [m.slice(0, 3), m.slice(4, 7), m.slice(8, 11)]; // where the three directions go
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const n = [cross(b, c), cross(c, a), cross(a, b)]; // and where normals go, also when a thing is stretched
  const isMirrored = a[0] * n[0][0] + a[1] * n[0][1] + a[2] * n[0][2] < 0;
  if (isMirrored) throw new Error('mirrored parts would be turned inside out');
  const turn = (values, [u, v, w], [x, y, z] = [0, 0, 0]) => {
    const result = new Float32Array(values.length);
    for (let i = 0; i < values.length; i += 3) for (let axis = 0; axis < 3; axis++) {
      result[i + axis] = values[i] * u[axis] + values[i + 1] * v[axis] + values[i + 2] * w[axis] + [x, y, z][axis];
    }
    return result;
  };
  const normals = turn(part.numbers.NORMAL.values, n);
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    for (let axis = 0; axis < 3; axis++) normals[i + axis] /= length;
  }
  const { POSITION, NORMAL } = part.numbers;
  return { ...part, numbers: { ...part.numbers, POSITION: { ...POSITION, values: turn(POSITION.values, [a, b, c], m.slice(12, 15)) }, NORMAL: { ...NORMAL, values: normals } } };
}
