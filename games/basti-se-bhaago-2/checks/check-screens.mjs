// Headless check of the screens that stop the game: node checks/check-screens.mjs
// Each says what happened and always offers a way on and a way out.
import { screenOf } from '../src/screen-rules.js';
import { missingOf, stakesOf } from '../src/hunt.js';
import { createVolume } from '../src/volume.js';
import { LEVELS } from '../src/courses/index.js';
import { WORDS } from '../src/words.js';

let failures = 0;
const expect = (isTrue, text) => {
  console.log(`${isTrue ? 'ok  ' : 'FAIL'} ${text}`);
  if (!isTrue) failures++;
};
const found = (...kinds) => (kind) => kinds.includes(kind);
const at = (state, more = {}) => screenOf({ state, isAsking: false, title: 'Level 1: Ghat', thing: { name: 'payal', isFound: false }, isSecret: false, missing: missingOf(LEVELS, found()), ...more });
const does = (screen) => screen.choices.map((choice) => choice.does).join();

const goesOn = ['driving', 'falling', 'grabbed', 'ending'];
expect(goesOn.every((state) => at(state) === null), 'no screen while the game goes on');
expect(does(at('driving', { isAsking: true })) === 'resume,again,menu' && at('driving', { isAsking: true }).hasVolume, 'paused: on, again, menu and the volume');
expect(does(at('ending', { isAsking: true })) === 'resume,menu', 'paused in an ending: there is no level to begin again');
const lost = ['fallen', 'dead', 'empty', 'caught'].map((state) => at(state));
expect(lost.every((screen) => does(screen) === 'back,again,menu' && screen.text) && new Set(lost.map(({ heading }) => heading)).size === 4, 'lost: four reasons, each in its own words');
expect(at('finished').text.includes(WORDS.screens.leftBehind('payal')) && at('finished', { thing: { name: 'payal', isFound: true } }).text.includes(WORDS.screens.found('payal')), 'level done: it says whether the thing was found');
expect(!/undefined|null/.test(at('finished', { thing: null }).text), 'also where nothing lies');
const lastHere = at('finished', { isLastHere: true });
expect(does(lastHere) === 'full,replay,menu' && lastHere.text.endsWith(WORDS.full.more) && does(at('finished')) === 'next,replay,menu', 'on itch.io the last level there leads to the full game, elsewhere to the next level');
const death = at('ended', { missing: missingOf(LEVELS, found('payal', 'ticket', 'photo')) });
expect(does(death) === 'level,menu' && death.choices[0].level === 2 && death.choices[0].label === WORDS.screens.choices.fetch(WORDS.things.chunri, 2), `dead at home: straight to the first one missing (${death.choices[0].label})`);
expect(does(at('ended', { isSecret: true, missing: [] })) === 'menu', 'she is home: the menu');
expect(stakesOf(LEVELS, 6, found('payal', 'ticket', 'photo')).how === WORDS.stakes.missing([{ name: WORDS.things.chunri, level: 2 }, { name: WORDS.things.chitthi, level: 4 }]), 'before the last level the missing ones are named');

const shelf = new Map();
const storage = { getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) };
createVolume(storage).set(0);
expect(createVolume(storage).share() === 0, 'silence is remembered too');
const spoilt = ['', 'x', '7', '-1'].map((text) => {
  shelf.set('basti-se-bhaago-2:volume', text);
  return createVolume(storage).share();
});
expect(spoilt.every((share) => share === 1) && createVolume(new Map()).share() === 1, 'and what is spoilt counts as full');
process.exitCode = failures ? 1 : 0;
