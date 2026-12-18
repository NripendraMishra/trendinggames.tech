// Headless check of the languages: node checks/check-words.mjs
// Each has all the parts that Hindi has, and its own printed pictures. index.html asks for its words in vite.config.js, which stops at a missing one.
import { existsSync } from 'node:fs';
import { LANGUAGES } from '../src/words.js';

let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};

/** Every part with its path and what it is: a text, or a function of so many things. */
const partsOf = (words, path = '') => Object.entries(words).flatMap(([key, part]) => {
  const here = path ? `${path}.${key}` : key;
  return typeof part === 'object' ? partsOf(part, here) : [`${here} ${typeof part}${typeof part === 'function' ? part.length : ''}`];
});

const wanted = partsOf(LANGUAGES.hindi);
for (const [name, words] of Object.entries(LANGUAGES)) {
  const parts = partsOf(words);
  const wrong = [...wanted.filter((part) => !parts.includes(part)), ...parts.filter((part) => !wanted.includes(part))];
  expect(!wrong.length, `${name}: ${parts.length} parts, missing or too many: ${wrong.join(', ') || 'none'}`);
  const pictures = ['posters', 'news', 'keepsakes', 'car_papers'].filter((picture) => !existsSync(new URL(`../public/textures/${words.folder}${picture}.webp`, import.meta.url)));
  expect(!pictures.length, `${name}: printed pictures that are missing: ${pictures.join(', ') || 'none'}`);
}
process.exitCode = failures ? 1 : 0;
