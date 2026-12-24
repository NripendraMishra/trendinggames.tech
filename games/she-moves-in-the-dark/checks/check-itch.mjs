// The way from itch.io to our site: what was won there comes along, and nothing else does.
import assert from 'node:assert/strict';
import { arrivalFrom, goOnUrl, IS_ITCH, ITCH_NIGHTS, SITE_URL, withoutArrival } from '../src/itch.js';
import { NIGHTS } from '../src/nights.js';
import { createProgress } from '../src/progress.js';

const CUTS = 9;
const comesWith = (best) => arrivalFrom(new URL(goOnUrl(best)).search, CUTS);

assert.equal(IS_ITCH, false, 'nothing but the itch build is one');
assert.equal(NIGHTS.length, 5, 'our site has all the nights');
for (const best of [[], [7], [9, 6]]) assert.deepEqual(comesWith(best), best);
assert.equal(goOnUrl([]), SITE_URL);
for (const search of ['', new URL(SITE_URL).search, '?won=', '?won=x', '?won=10', '?won=9.', '?won=-1', '?won=7.7.7', '?won=1e0.2']) assert.deepEqual(arrivalFrom(search, CUTS), [], search);
assert.equal(withoutArrival(goOnUrl([9, 6])), SITE_URL);

function visitWith(...before) {
  let kept = null;
  const progress = createProgress(() => ({ getItem: () => kept, setItem: (place, text) => (kept = text) }), NIGHTS.length, CUTS);
  before.forEach((found, at) => progress.win(at, found));
  comesWith([9, 6]).forEach((found, at) => progress.win(at, found));
  return progress;
}
assert.equal(visitWith().next, ITCH_NIGHTS, 'a new player goes on with the first night that itch.io does not have');
assert.deepEqual(visitWith(7, 8, 9).best, [9, 8, 9], 'nobody loses what they have here already');
console.log(`itch ok: ${ITCH_NIGHTS} nights there, and on from Night ${ITCH_NIGHTS + 1} here`);
