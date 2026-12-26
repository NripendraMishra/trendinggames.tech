// How hard is a whole night? Several kinds of players (see players.mjs) play it many times; the numbers tell, nothing is judged here.
// node checks/measure-nights.mjs [nights of each kind] [kinds, with commas between]
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { KINDS, playNight } from './players.mjs';
import { playAll } from './side-by-side.mjs';
import { mean, percent } from './wanderer.mjs';

const SIDE_BY_SIDE = 10;

if (isMainThread) await measure(Number(process.argv[2] ?? 60), process.argv[3]?.split(',') ?? Object.keys(KINDS));
else parentPort.postMessage(workerData.map(([kind, seed]) => playNight(kind, seed, { scares: 1 })));

async function measure(count, kinds) {
  const played = await playAll(import.meta.url, kinds.flatMap((kind) => Array.from({ length: count }, (_, i) => [kind, 101 + i * 13])), SIDE_BY_SIDE);
  kinds.forEach((kind, i) => tell(kind, played.slice(i * count, (i + 1) * count)));
}

function tell(kind, nights) {
  const share = (is) => percent(mean(nights.map((night) => (is(night) ? 1 : 0))));
  const middle = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1] : NaN);
  const minutes = (seconds) => `${(seconds / 60).toFixed(1)} min`;
  const count = (names) => Object.entries(names.reduce((all, name) => ({ ...all, [name]: (all[name] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([name, times]) => `${name} ${times}`).join(', ');
  const out = nights.filter(({ end }) => end === 'out');
  const dead = nights.filter(({ end }) => end === 'mistress');
  const caught = nights.flatMap((night) => night.caught);
  const sum = (what) => nights.reduce((all, night) => all + night[what], 0);
  console.log(`\n${kind.toUpperCase()}, ${nights.length} nights: ${count(nights.map(({ end }) => end))}. Out ${share(({ end }) => end === 'out')}, never caught ${share(({ caught: times }) => !times.length)}`);
  console.log(`  out after ${minutes(middle(out.map(({ seconds }) => seconds)))}, dead after ${minutes(middle(dead.map(({ seconds }) => seconds)))}; first caught after ${minutes(middle(nights.filter(({ caught: times }) => times.length).map(({ caught: [first] }) => first.at)))}`);
  console.log(`  things found by the dead: ${count(dead.map(({ caught: times }) => times.at(-1).thefts))}; died in: ${count(dead.map(({ caught: times }) => times.at(-1).room))}`);
  console.log(`  caught ${(caught.length / nights.length).toFixed(2)} a night, by things found: ${count(caught.map(({ thefts }) => thefts))}; ${count(caught.map(({ how }) => how))}`);
  console.log(`  between her cry and her hands: ${middle(caught.map(({ after }) => after)).toFixed(1)} s, under 3 s in ${percent(mean(caught.map(({ after }) => (after < 3 ? 1 : 0))))}; she was ${middle(caught.map(({ from }) => from)).toFixed(1)} m away`);
  console.log(`  hunts ${(sum('hunts') / nights.length).toFixed(1)}, shaken off ${percent(sum('lost') / sum('hunts'))}; hidden ${(sum('hides') / nights.length).toFixed(1)} times`);
  console.log(`  candle left: ${percent(middle(nights.map(({ candle }) => candle)))} (${percent(middle(out.map(({ candle }) => candle)))} of who got out, least ${percent(Math.min(...nights.map(({ candle }) => candle)))}); matches left ${middle(nights.map(({ matches }) => matches))}, none left ${share(({ matches }) => matches === 0)}; dark ${percent(mean(nights.map(({ dark }) => dark)))}`);
  console.log(`  she is first near after ${middle(nights.map(({ first }) => first ?? Infinity)).toFixed(0)} s, near ${percent(mean(nights.map(({ near }) => near)))} of the time; longest calm ${middle(nights.map(({ calms }) => Math.max(...calms))).toFixed(0)} s, at most ${Math.max(...nights.flatMap(({ calms }) => calms)).toFixed(0)} s`);
  console.log(`  worth of the bag of who got out: ${middle(out.map(({ worth }) => worth))}`);
  const legs = ['library-key', 'diary', 'comb', 'attic-key', 'doll', 'ring', 'main-key'];
  console.log(`  found after: ${legs.map((id) => `${id} ${middle(nights.map((night) => night.legs[id]).filter(Boolean))} s (${share((night) => night.legs[id])})`).join(', ')}`);
}
