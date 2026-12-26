// The languages: has each every word, does the game pick the right one and keep it, and is the writing on the child's wall there in each?
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLanguage } from '../src/language.js';
import { roomOf } from '../src/plan.js';
import SIZES from '../src/prop-sizes.json' with { type: 'json' };
import { LANGUAGES, setWords, withoutKeys, WORDS } from '../src/words.js';

const names = Object.keys(LANGUAGES);
const NUMBERS = [0, 1, 2, 3]; // what a text may be given: how many things, minutes and the like

/** The same places in the same order, with the kind of what stands there instead of the words. */
function shapeOf(words) {
  if (typeof words !== 'object') return typeof words;
  return Object.entries(words).map(([place, inside]) => [place, shapeOf(inside)]);
}

/** All texts, by their places: { 'found.ring': 'Her ring. …' }. */
function textsOf(words, place = '') {
  if (typeof words === 'string') return { [place]: words };
  if (typeof words === 'function') return Object.fromEntries(NUMBERS.map((number) => [`${place}(${number})`, words(number, number)]));
  return Object.assign({}, ...Object.entries(words).map(([key, inside]) => textsOf(inside, place ? `${place}.${key}` : key)));
}

// 1. The words.
const english = textsOf(LANGUAGES.english);
const MAY_BE_THE_SAME = /^(menu|score|keys\.\d\.0|keyNames\.library|result\.(time|lost)\(.*|bargain\..*\.0|caught\.0)$/;
for (const [name, words] of Object.entries(LANGUAGES)) {
  assert.deepEqual(shapeOf(words), shapeOf(LANGUAGES.english), `${name} has other places than english`);
  for (const [place, text] of Object.entries(textsOf(words))) {
    assert.ok((text.trim() || place === 'caught.0') && !/undefined|NaN/.test(text), `${name}, ${place}: "${text}"`);
    assert.ok(name === 'english' || text !== english[place] || MAY_BE_THE_SAME.test(place), `${name}, ${place} is still English: "${text}"`);
    assert.equal(/^“.*”$/.test(text), /^“.*”$/.test(english[place]), `${name}, ${place}: only what somebody says is in quotation marks`);
  }
  for (const [which, [who]] of Object.entries(words.bargain)) assert.equal(who, LANGUAGES.english.bargain[which][0], `${name}: who says ${which}`);
}

// On a phone: no key is left over, and what has none stays as it is.
for (const [name, words] of Object.entries(LANGUAGES)) {
  for (const place of ['open', 'shut', 'hide', 'take', 'locked', 'unlock', 'comeOut', 'strike', 'throwAway', 'goOut', 'skip', 'giveThem', 'burnThem', 'strikeFirst']) {
    assert.match(words[place], /^[EFG] – ./, `${name}, ${place}: which key?`);
    assert.match(withoutKeys(words[place]), /^\p{Lu}(?! –)/u, `${name}, ${place}: "${withoutKeys(words[place])}"`);
  }
  for (const place of ['noMatches', 'wait']) assert.equal(withoutKeys(words[place]), words[place]);
}
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
for (const name of Object.keys(LANGUAGES.english.fingers)) assert.ok(page.includes(`id="${name}-icon"`), `${name} has its icon`);

// 2. The choice.
for (const name of names) {
  setWords(name);
  assert.equal(WORDS, LANGUAGES[name], 'whoever imported the words has the new ones');
}
const shelf = new Map();
const storage = () => ({ getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) });
assert.equal(createLanguage(storage, names).name, 'english', 'a new player gets English');
createLanguage(storage, names).choose('spanish');
assert.equal(createLanguage(storage, names).name, 'spanish', 'kept for the next visit');
for (const rubbish of ['', '"klingon"', '"toString"', '7', 'null']) {
  shelf.set([...shelf.keys()][0], rubbish);
  assert.equal(createLanguage(storage, names).name, 'english', `kept ${rubbish}`);
}
const refusing = createLanguage(() => { throw new Error('refused'); }, names);
refusing.choose('hinglish');
assert.equal(refusing.name, 'hinglish', 'without a storage it holds until the page closes');

// 3. The wall.
const writings = roomOf('childs-room').things.filter(({ language }) => language);
assert.deepEqual(writings.map(({ language }) => language), names, 'the child wrote it in every language');
for (const { prop } of writings) assert.deepEqual(SIZES[prop], SIZES[writings[0].prop], `${prop} is as large as the others`);

console.log(`words ok: ${names.join(', ')}, ${Object.keys(english).length} texts each`);
