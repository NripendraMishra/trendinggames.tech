// Writes how much room every thing in public/models takes to src/prop-sizes.json, so that the rules (what is in the way, where
// one can walk) and the checks need no models. Run it after split_sets.py. Usage: node art/measure_props.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const MODELS = new URL('../public/models/', import.meta.url);
const round = (value) => Math.round(value * 1000) / 1000;

const sizes = {};
for (const { name: set } of readdirSync(MODELS, { withFileTypes: true }).filter((entry) => entry.isDirectory())) {
  for (const file of readdirSync(new URL(`${set}/`, MODELS))) {
    const glb = readFileSync(new URL(`${set}/${file}`, MODELS));
    const { nodes: [{ name, translation, rotation, scale }], meshes: [{ primitives }], accessors } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
    if ([translation, rotation, scale].some(Boolean)) throw new Error(`${set}/${name} is not at the origin`);
    const extents = primitives.map(({ attributes }) => accessors[attributes.POSITION]);
    sizes[`${set}/${name}`] = {
      min: [0, 1, 2].map((axis) => round(Math.min(...extents.map(({ min }) => min[axis])))),
      max: [0, 1, 2].map((axis) => round(Math.max(...extents.map(({ max }) => max[axis])))),
    };
  }
}
writeFileSync(new URL('../src/prop-sizes.json', import.meta.url), `${JSON.stringify(sizes, null, 1).replace(/\[\s+([^\]]*?)\s+\]/g, (_, list) => `[${list.replace(/\s+/g, ' ')}]`)}\n`);
console.log(`${Object.keys(sizes).length} things measured`);
