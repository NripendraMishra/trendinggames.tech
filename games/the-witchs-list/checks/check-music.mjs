// The music: is every piece there and as long as the game believes, does the one that rises break off right at the blow, does the music of the
// hunt grow as it should, and does it never tell of the mistress what the thief cannot know?
import { readdirSync, statSync } from 'node:fs';
import { createDeath } from '../src/deaths.js';
import { createEnding } from '../src/endings.js';
import LENGTHS from '../src/music-lengths.json' with { type: 'json' };
import { createNight } from '../src/night.js';
import { START } from '../src/plan.js';
import { RISES } from '../src/scene.js';
import { createTension } from '../src/tension.js';

const DT = 1 / 60;
const KILOBITS = 64; // a second, see art/music.py
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const folder = new URL('../public/music/', import.meta.url);
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// 1. The files.
const names = Object.keys(LENGTHS).sort();
expect(`${readdirSync(folder).map((file) => file.replace('.mp3', '')).sort()}` === `${names}`, `${names.length} pieces, and none too many`);
const wrong = names.filter((name) => { const more = (statSync(new URL(`${name}.mp3`, folder)).size * 8) / KILOBITS / 1000 - LENGTHS[name]; return more < 0 || more > 0.6; });
expect(!wrong.length, `each is as long as src/music-lengths.json says${wrong.length ? `, but not ${wrong}` : ''}`);

// 2. The scenes.
const from = { ...START, yaw: Math.PI };
/** Returns { when each cue came, over }. */
function times(scene, longest = 40) {
  const came = {};
  while (!scene.isOver && scene.seconds < longest) for (const [what, detail] of scene.step(DT)) came[what === 'music' ? detail : what] = scene.seconds;
  return { ...came, over: scene.seconds };
}
const blows = { candle: times(createDeath('candle', from)), list: times(createDeath('list', from)), burned: times(createEnding('burned', from)) };
const gave = times(createEnding('gave', from));
expect(LENGTHS.rises === RISES, `the rising piece takes ${RISES} s, as the scenes believe`);
expect(Object.values(blows).every(({ rises, face, takes }) => Math.abs((face ?? takes) - rises - RISES) < 0.03), 'and breaks off right when her face comes, or when the mistress takes the witch');
expect(gave.bound + LENGTHS.bound <= gave.over && blows.burned.free + LENGTHS.free <= blows.burned.over + 0.25, 'the music of both endings is over when the last card comes');
expect(blows.burned.free > blows.burned.takes + 3, 'after she has taken the witch it is still for a while');

// 3. The hunt.
/** Goes on for so many seconds; returns how loud both are then. */
const after = (tension, seconds, state) => { for (let t = 0; t < seconds; t += DT) tension.step(DT, state); return { stalks: tension.stalks, chase: tension.chase }; };
const tension = createTension();
const quiet = ['stands', 'roams', 'listens', 'searches', 'suspects'].every((mood) => { const { stalks, chase } = after(tension, 10, { mood, distance: 2 }); return stalks === 0 && chase === 0; });
expect(quiet, 'nothing is heard before she has seen the thief, whatever she does');
const begins = after(tension, 1, { mood: 'startled', distance: 9 }).chase;
expect(begins > 0.45, `a second after she has seen them it is there (${begins.toFixed(2)})`);
const far = after(tension, 2, { mood: 'hunts', distance: 9 }).chase;
const upon = after(tension, 2, { mood: 'hunts', distance: 1 }).chase;
const long = after(tension, 20, { mood: 'hunts', distance: 9 }).chase;
expect(upon > far + 0.2 && long > far + 0.2, `it grows the nearer she is, and the longer it lasts (${far.toFixed(2)}; near ${upon.toFixed(2)}, long ${long.toFixed(2)})`);
const sought = after(tension, 8, { mood: 'searches', distance: 6 });
expect(sought.chase < 0.05 && sought.stalks > 0.9, 'she has lost them and looks for them: no drums, but not still either');
const gone = [2, 40].map((seconds) => after(tension, seconds, { mood: 'roams', distance: 6 }).stalks);
expect(gone[0] > 0.5 && gone[1] === 0, 'when she gives up it takes its time to go');
after(tension, 9, { mood: 'hunts', distance: 2 });
const caught = after(tension, 0.8, {});
expect(caught.chase === 0 && caught.stalks === 0, 'when she has them it stops at once: one hears her scream');
expect(after(tension, 5, { isAsked: true }).stalks > 0.7 && after(tension, 0.8, {}).stalks === 0, 'the witch waits for the answer: it presses, until they have answered');

// 4. A whole night: the thief stands in the hall with the candle and waits for her.
const night = createNight({ hasOpening: false }, dice(5));
const heard = createTension();
let [seen, early, hunted, loudest] = [false, 0, 0, 0];
for (let t = 0; t < 400 && night.phase === 'free'; t += DT) {
  const happened = night.step(DT, { ahead: 0, aside: 0, isRunning: false, yaw: START.yaw, pitch: 0 });
  seen ||= happened.some(([what]) => what === 'saw' || what === 'felt');
  const { mood } = night.mistress;
  heard.step(DT, { mood, distance: Math.hypot(night.mistress.x - night.thief.x, night.mistress.z - night.thief.z) });
  if (!seen) early = Math.max(early, heard.chase, heard.stalks);
  if (mood === 'hunts') { hunted += DT; loudest = Math.max(loudest, heard.chase); }
}
expect(night.phase === 'caught' && early === 0 && loudest > 0.6, `a night: still until she sees the thief, then ${hunted.toFixed(1)} s of hunt, up to ${loudest.toFixed(2)}`);

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
