// Packs the models in public/models for a quicker download (EXT_meshopt_compression); the game unpacks them while loading.
// Run it after a model has been exported from Blender again. Files that are packed already are left alone.
// Usage: node shrink_models.mjs <folder of the meshoptimizer package>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { MeshoptEncoder } = await import(pathToFileURL(join(resolve(process.argv[2]), 'meshopt_encoder.module.js')));
await MeshoptEncoder.ready;

const MODELS = new URL('../public/models/', import.meta.url);
const PACKING = 'EXT_meshopt_compression';
const FLOAT = 5126;
const BYTES = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 };
const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const ARRAYS = { 5123: Uint16Array, 5125: Uint32Array };
const BITS = { POSITION: 15, NORMAL: 9, TEXCOORD_0: 15, WEIGHTS_0: 9 }; // kept of each number: 15 of them is a tenth of a millimetre on a person

for (const name of readdirSync(MODELS).filter((file) => file.endsWith('.glb'))) {
  const file = new URL(name, MODELS);
  const before = readFileSync(file);
  const after = pack(before);
  if (!after) continue;
  writeFileSync(file, after);
  console.log(`${name}: ${before.length >> 10} -> ${after.length >> 10} KB`);
}

function pack(glb) {
  const jsonLength = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength));
  if (gltf.extensionsUsed?.includes(PACKING)) return null;
  const all = glb.subarray(28 + jsonLength);
  const views = gltf.bufferViews.map(({ byteOffset = 0, byteLength }) => new Uint8Array(all.subarray(byteOffset, byteOffset + byteLength))); // copies, so that they are aligned
  const jobs = new Map(); // number of a view -> { count, size, mode, bits }

  const primitives = gltf.meshes.flatMap((mesh) => mesh.primitives);
  const accessorsOf = ({ indices, attributes }) => [indices, ...Object.values(attributes)];
  const uses = Map.groupBy(primitives.flatMap(accessorsOf), (accessor) => accessor);
  for (const primitive of primitives) {
    const isAlone = accessorsOf(primitive).every((accessor) => uses.get(accessor).length === 1);
    if (isAlone && !primitive.targets) reorder(primitive); // neighbours next to each other pack better
    addJob(primitive.indices, 'TRIANGLES');
    for (const [kind, accessor] of Object.entries(primitive.attributes)) addJob(accessor, 'ATTRIBUTES', BITS[kind]);
  }

  const chunks = [];
  let length = 0;
  let unpackedLength = 0;
  gltf.bufferViews.forEach((view, i) => {
    const job = jobs.get(i);
    const bytes = job ? packed(views[i], job) : views[i];
    if (job) {
      const { count, size, mode, bits } = job;
      const filter = bits ? { filter: 'EXPONENTIAL' } : {};
      view.extensions = { [PACKING]: { buffer: 0, byteOffset: length, byteLength: bytes.length, byteStride: size, count, mode, ...filter } };
      Object.assign(view, { buffer: 1, byteOffset: unpackedLength, byteLength: count * size });
      unpackedLength += padded(count * size);
    } else {
      view.byteOffset = length;
    }
    chunks.push(bytes, new Uint8Array(padded(bytes.length) - bytes.length));
    length += padded(bytes.length);
  });
  gltf.buffers = [{ byteLength: length }, { byteLength: unpackedLength, extensions: { [PACKING]: { fallback: true } } }];
  for (const list of ['extensionsUsed', 'extensionsRequired']) gltf[list] = [...(gltf[list] ?? []), PACKING];
  return glbOf(gltf, Buffer.concat(chunks));

  function addJob(number, mode, bits) {
    const { bufferView, componentType, type, count, sparse } = gltf.accessors[number];
    const size = BYTES[componentType] * PARTS[type];
    if (bufferView === undefined || sparse || (mode === 'ATTRIBUTES' && size % 4)) return;
    if (views[bufferView].length !== count * size) throw new Error(`view ${bufferView} holds more than one thing`);
    jobs.set(bufferView, { count, size, mode, bits: componentType === FLOAT ? bits : undefined });
  }

  function reorder({ indices, attributes }) {
    const { bufferView, componentType, count } = gltf.accessors[indices];
    const own = new ARRAYS[componentType](views[bufferView].buffer, 0, count);
    const order = Uint32Array.from(own);
    const [newPlaces] = MeshoptEncoder.reorderMesh(order, true, true);
    if (newPlaces.includes(0xffffffff)) return; // it has points that no triangle uses
    own.set(order);
    for (const number of Object.values(attributes)) {
      const view = views[gltf.accessors[number].bufferView];
      const size = view.length / newPlaces.length;
      const old = view.slice();
      newPlaces.forEach((to, from) => view.set(old.subarray(from * size, (from + 1) * size), to * size));
    }
  }
}

function packed(bytes, { count, size, mode, bits }) {
  const source = bits ? MeshoptEncoder.encodeFilterExp(new Float32Array(bytes.buffer, 0, (count * size) / 4), count, size, bits) : bytes;
  return MeshoptEncoder.encodeGltfBuffer(source, count, size, mode);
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
