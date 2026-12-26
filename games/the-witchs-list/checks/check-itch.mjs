// The itch.io build: a bot plays it until it is over, with every pair of things that one can steal first, and goes on from its link in the whole game until it is out.
import { WANTED } from '../src/chain.js';
import { arrivalFrom, furtherOf, goOnUrl, ITCH_THEFTS, SITE_URL } from '../src/itch.js';
import { DT, findOf, goTo, placesFor, quiet, use } from './guide.mjs';
import { apart, STILL } from './wanderer.mjs';

const ROUTE = ['clock', 'library-key', 'diary', 'comb', 'drawer', 'attic-key', 'doll', 'ring', 'main-key', 'exit'];
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };

/** Goes on as long as the night does, without the things in leftOut. Returns everything that happened, and where it got stuck, or ''. */
function goOn(night, leftOut = []) {
  const all = [];
  const step = night.step;
  night.step = (...given) => { const happened = step(...given); all.push(...happened); return happened; };
  for (const id of ROUTE) {
    if (night.phase !== 'free') break;
    const find = findOf(night, id);
    if (leftOut.includes(id) || (id !== 'exit' && (night.chain.has.has(id) || night.chain.opened.includes(id)))) continue;
    const places = placesFor(night, find).sort((a, b) => apart(a, find) - apart(b, find));
    if (!places.length || goTo(night, places[Math.floor(places.length / 3)], true) === Infinity || !use(night, find).length) return { all, stuck: id };
  }
  for (let t = 0; t < 6; t += DT) night.step(DT, STILL);
  return { all, stuck: '' };
}

for (const leftOut of [[], ['comb'], ['diary'], ['diary', 'comb']]) {
  const part = quiet({ endsAfter: ITCH_THEFTS });
  part.bag.put([{ what: 'goblet', prop: 'loot/goblet', kind: 'valuable', turn: 0 }]);
  const { all, stuck } = goOn(part, leftOut);
  const names = all.map(([what]) => what);
  const taken = WANTED.filter((id) => part.chain.has.has(id));
  const told = names.filter((what) => ['worse', 'keep', 'parts', 'over', 'forget'].includes(what)).join();
  expect(!stuck && taken.length === ITCH_THEFTS && part.phase === 'over' && part.end === 'part' && !part.isDead && told === 'worse,keep,worse,keep,parts,over', `${taken.join(' and ')}: then it is over, and the night stays kept`);

  const state = all.findLast(([what]) => what === 'keep')[1];
  const url = new URL(goOnUrl(state, 'spanish'));
  const arrival = arrivalFrom(url.hash);
  expect(url.href.startsWith(SITE_URL) && arrival.language === 'spanish' && JSON.stringify(arrival.state) === JSON.stringify(state), `the link brings all of it to the site (${url.href.length} letters, ${url.search.length} of them for the server)`);

  const whole = quiet();
  whole.resume(arrival.state);
  const end = goOn(whole);
  expect(!end.stuck && whole.phase === 'bargain' && whole.bag.worth === part.bag.worth, `there the bot goes on and gets all four to the main door${end.stuck && `: stuck at ${end.stuck}`}`);

  const again = quiet({ endsAfter: ITCH_THEFTS });
  again.resume(state);
  expect(again.phase === 'over' && again.end === 'part', 'who loads the itch page again is still at its end');
  again.begin();
  expect(again.phase === 'free' && again.end === '' && again.chain.wanted === 0, 'and can begin a new night');
}

const having = (...has) => ({ has });
const [none, one, two, three] = [null, having('diary'), having('diary', 'library-key', 'comb'), having('diary', 'comb', 'doll')];
expect(furtherOf(none, two) === two && furtherOf(one, two) === two && furtherOf(three, two) === three && furtherOf(one, none) === one && furtherOf(none, none) === null, 'a night on the site that has come further is not lost by the link');
const damaged = ['', '#', '#faq', '#night=', '#night=%', '#night=null', '#night=7', '#night={}', `#night=${encodeURIComponent('{"night":{"version":1,"state":{"has":["sword"]}}}')}`];
expect(damaged.every((hash) => arrivalFrom(hash) === null), 'any other address, and a damaged link, is a visit like every other');

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
console.log('The part on itch.io ends with the second theft, and the whole game goes on from there.');
