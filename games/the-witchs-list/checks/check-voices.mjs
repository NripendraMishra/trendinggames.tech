// The voices: is every line of the witch and the mistress recorded, with the words that the player reads, can each be heard to its end, and
// does her mouth move just as long? For the English words; other languages are for reading only.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createDeath, FACE } from '../src/deaths.js';
import { ASKS, createEnding } from '../src/endings.js';
import { createOpening } from '../src/opening.js';
import { START } from '../src/plan.js';
import LENGTHS from '../src/voice-lengths.json' with { type: 'json' };
import { WORDS } from '../src/words.js';

const DT = 1 / 60;
const LATE = 0.35; // seconds that her mouth may move longer than the voice, or that she may be cut short by a breath
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const at = (file) => new URL(`../${file}`, import.meta.url);

/** Name of each recording to the words on the screen. */
const said = {
  ...Object.fromEntries(WORDS.opening.map((line, i) => [`opening-${i}`, line])),
  'begun-short': WORDS.begunShort,
  worst: WORDS.worst,
  ...Object.fromEntries(Object.entries(WORDS.whisper).map(([id, line]) => [`whisper-${id}`, line])),
  ...Object.fromEntries(WORDS.threats.candle.map((line, i) => [`candle-${i}`, line])),
  ...Object.fromEntries(WORDS.threats.list.flatMap((line, i) => (Array.isArray(line) ? line.map((one, wanted) => [`list-${i}-${wanted}`, one]) : [[`list-${i}`, line]]))),
  ...Object.fromEntries(Object.entries(WORDS.bargain).map(([which, [, line]]) => [which, line])),
};
const plain = (line) => line.replace(/[“”]/g, '');
const spoken = Object.fromEntries([...readFileSync(at('art/voice_lines.py'), 'utf8').matchAll(/^ {4}"([\w-]+)": \((\w+), "(?:\[.*?\] )?(.*)"\)/gm)].map(([, name, who, line]) => [name, { who: who.toLowerCase(), line }]));

// 1. The words.
const wrong = Object.entries(said).filter(([name, line]) => spoken[name]?.line !== plain(line)).map(([name]) => name);
expect(!wrong.length, `${Object.keys(said).length} lines are spoken as they are written${wrong.length ? `, but not ${wrong}` : ''}`);
expect(`${spoken['opening-2'].line} ${spoken['begun-key'].line}` === plain(WORDS.begun), 'who skipped the opening hears the whole list out of two recordings');
expect(Object.entries(WORDS.bargain).every(([which, [who]]) => spoken[which].who === who), 'each by whom it belongs to');
const names = Object.keys(spoken).sort();
const files = readdirSync(at('public/voices')).map((file) => file.replace('.mp3', '')).sort();
expect(`${files}` === `${names}` && `${Object.keys(LENGTHS).sort()}` === `${names}` && names.every((name) => existsSync(at(`art/voices/${name}.mp3`))), `there are ${names.length} recordings, and none too many`);

// 2. The time for them.
/** Plays a scene. nameOf: of the recording that a cue starts, or undefined. Returns [{ name, from, talks: seconds that her mouth moves after it began }]. */
function listen(scene, nameOf, seconds) {
  const heard = [];
  for (let t = 0; t < seconds; t += DT) {
    for (const one of scene.step(DT)) if (nameOf(one)) heard.push({ name: nameOf(one), from: scene.seconds, talks: 0 });
    if (heard.length && scene.isTalking) heard.at(-1).talks += DT;
  }
  return heard;
}
/** ends: seconds when nothing can be heard any more, isSeen: her mouth. */
function fits(what, heard, ends, isSeen = true) {
  const tooLong = heard.filter(({ name, from }, i) => from + LENGTHS[name] > (heard[i + 1]?.from ?? ends) + 0.02);
  const babbles = heard.filter(({ name, talks }) => isSeen && spoken[name].who === 'witch' && Math.abs(talks - LENGTHS[name]) > LATE);
  expect(heard.length && !tooLong.length, `${what}: ${heard.length} lines, each can be heard to its end${tooLong.length ? `, but not ${tooLong.map(({ name }) => name)}` : ''}`);
  if (isSeen) expect(!babbles.length, `${what}: her mouth moves with her voice${babbles.length ? `, but not for ${babbles.map(({ name, talks }) => `${name} ${talks.toFixed(1)} s`)}` : ''}`);
}

const from = { ...START, yaw: Math.PI };
fits('the opening', listen(createOpening(), ([what, which]) => what === 'line' && `opening-${which}`, 23), 21);
fits('the candle is gone', listen(createDeath('candle', from), ([what, which]) => what === 'threat' && `candle-${which}`, 7), 7.6, false);
const longest = [0, 1, 2, 3].map((wanted) => `list-1-${wanted}`).sort((a, b) => LENGTHS[b] - LENGTHS[a])[0];
fits('not all four', listen(createDeath('list', from), ([what, which]) => what === 'threat' && (which === 1 ? longest : `list-${which}`), 14), 14.7 - FACE.bites);
fits('all four', listen(createEnding('asks', from), ([what, which]) => what === 'says' && which, ASKS), ASKS);
fits('given', listen(createEnding('gave', from), ([what, which]) => what === 'says' && which, 17), 15.4);
fits('burned', listen(createEnding('burned', from), ([what, which]) => what === 'says' && which, 21), 19.2);

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
