// Every language has every word, and the game picks the right one of them.
import assert from 'node:assert/strict';
import { createLanguage, languageFor } from '../src/language.js';
import { NIGHTS } from '../src/nights.js';
import { clockAt, LANGUAGES, speak, WORDS } from '../src/words.js';

const names = Object.keys(LANGUAGES);
const rooms = NIGHTS.map(({ room }) => room);

/** The same places in the same order, with the kind of what stands there instead of the words. */
function shapeOf(words) {
  if (typeof words !== 'object') return typeof words;
  return Object.entries(words).map(([place, inside]) => [place, shapeOf(inside)]);
}

/** All texts; those that are given something get a 2. */
function textsOf(words) {
  if (typeof words === 'string') return [words];
  if (typeof words === 'function') return [words(2)];
  return Object.values(words).flatMap(textsOf);
}

const ids = [...new Set(rooms.flatMap(({ changes }) => changes.map(({ id }) => id)))].sort();
for (const [name, words] of Object.entries(LANGUAGES)) {
  assert.deepEqual(shapeOf(words), shapeOf(LANGUAGES.english), `${name} has other places than english`);
  assert.deepEqual(Object.keys(words.changes).sort(), ids, `${name}: words without a change, or a change without words`);
  assert.deepEqual(Object.keys(words.rooms).sort(), rooms.map(({ id }) => id).sort(), `${name}: rooms`);
  const { lost, ...others } = words; // its text is given a clock, not a number
  for (const text of [...textsOf(others), lost.title, lost.text('3:20')]) assert.ok(text.trim() && !/undefined|NaN/.test(text), `${name}: "${text}"`);
  assert.equal(new Set(Object.values(words.changes)).size, ids.length, `${name}: two changes with the same words`);
}

const { english, spanish } = LANGUAGES;
assert.deepEqual([0, 1, 2].map(english.result.mistakes), ['mistakes', 'mistake', 'mistakes']);
assert.deepEqual([0, 1, 2].map(spanish.result.lost), ['noches perdidas', 'noche perdida', 'noches perdidas']);
assert.deepEqual([20, 80, 200].map((minutes) => spanish.lost.text(clockAt(minutes)).split(' ella')[0]), ['A las 12:20', 'A la 1:20', 'A las 3:20']);

for (const name of names) {
  speak(name);
  assert.equal(WORDS, LANGUAGES[name], 'whoever imported the words has the new ones');
}

const players = [
  [['es-MX', 'en'], 'America/Mexico_City', 'spanish'],
  [['es'], 'Asia/Kolkata', 'spanish'],
  [['hi-IN', 'en'], 'America/New_York', 'hinglish'],
  [['en-US', 'hi'], 'Europe/London', 'hinglish'],
  [['en-IN'], 'Asia/Kolkata', 'hinglish'],
  [['en-GB'], 'Asia/Calcutta', 'hinglish'],
  [['en-US', 'es'], 'America/New_York', 'english'],
  [['pt-BR'], 'America/Sao_Paulo', 'english'],
  [['est-EE'], 'Europe/Tallinn', 'english'],
  [[], undefined, 'english'],
];
for (const [languages, timeZone, expected] of players) assert.equal(languageFor(languages, timeZone), expected, `${languages} in ${timeZone}`);

const shelf = new Map();
const storage = () => ({ getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) });
assert.equal(createLanguage(storage, names, 'english').name, 'english');
assert.equal(shelf.size, 0, 'a guess is not kept: the player may travel');
createLanguage(storage, names, 'english').choose('spanish');
assert.equal(createLanguage(storage, names, 'english').name, 'spanish', 'kept for the next visit');
for (const rubbish of ['', 'klingon', 'toString']) {
  shelf.set([...shelf.keys()][0], rubbish);
  assert.equal(createLanguage(storage, names, 'hinglish').name, 'hinglish', `kept "${rubbish}"`);
}
const refusing = createLanguage(() => { throw new Error('refused'); }, names, 'english');
refusing.choose('hinglish');
assert.equal(refusing.name, 'hinglish', 'without a storage it is still remembered until the page closes');
console.log(`words ok: ${names.join(', ')}, ${ids.length} changes each`);
