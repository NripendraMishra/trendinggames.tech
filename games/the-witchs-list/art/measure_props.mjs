// Writes how much room every thing in public/models takes to src/prop-sizes.json, so that the rules (what is in the way, where
// one can walk) and the checks need no models. Run it after shrink_models.mjs. Usage: node art/measure_props.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const MODELS = new URL('../public/models/', import.meta.url);
const round = (value) => Math.round(value * 1000) / 1000;

const sizes = {};
for (const file of readdirSync(MODELS).filter((name) => name.endsWith('-props.glb'))) {
  const glb = readFileSync(new URL(file, MODELS));
  const { scenes, nodes, meshes, accessors } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  const set = file.replace('-props.glb', '');
  for (const { name, mesh, translation, rotation, scale } of scenes[0].nodes.map((number) => nodes[number])) {
    if ([translation, rotation, scale].some(Boolean)) throw new Error(`${set}/${name} is not at the origin`);
    const extents = meshes[mesh].primitives.map(({ attributes }) => accessors[attributes.POSITION]);
    sizes[`${set}/${name}`] = {
      min: [0, 1, 2].map((axis) => round(Math.min(...extents.map(({ min }) => min[axis])))),
      max: [0, 1, 2].map((axis) => round(Math.max(...extents.map(({ max }) => max[axis])))),
    };
  }
}
writeFileSync(new URL('../src/prop-sizes.json', import.meta.url), `${JSON.stringify(sizes, null, 1).replace(/\[\s+([^\]]*?)\s+\]/g, (_, list) => `[${list.replace(/\s+/g, ' ')}]`)}\n`);
console.log(`${Object.keys(sizes).length} things measured`);
