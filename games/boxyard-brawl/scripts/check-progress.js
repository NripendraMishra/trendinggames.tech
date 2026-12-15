// npm run check-progress: proves stars, records, unlocked colours and the save without a browser.
import { LEVELS, PAINT_STARS, STARS, hasPlayed, isUnlocked, readProgress, recordMatch } from '../src/progress.js';
import { loadProgress, saveProgress } from '../src/save.js';
import { report, finish } from './report.js';

const same = (one, other) => JSON.stringify(one) === JSON.stringify(other);
const fresh = () => readProgress(null);

function checkMatches() {
  const won = LEVELS.map((level) => recordMatch(fresh(), level, { isWon: true, wrecks: 3 }).stars);
  report('a win brings stars', same(won, LEVELS.map((level) => STARS[level])) && same(won, [1, 2, 3]), won.join(', '));

  const progress = fresh();
  const first = recordMatch(progress, 'hard', { isWon: false, wrecks: 4 });
  const worse = recordMatch(progress, 'hard', { isWon: false, wrecks: 4 });
  const better = recordMatch(progress, 'hard', { isWon: true, wrecks: 5 });
  report('a loss brings none, but can be a best', first.stars === 0 && first.isNewBest && !worse.isNewBest && better.isNewBest, 'the same score again is no new best');
  report('nothing wrecked is no best', !recordMatch(fresh(), 'easy', { isWon: false, wrecks: 0 }).isNewBest, '0 wrecks');
  report('each level has its own record', same(progress.records, { easy: { played: 0, won: 0, best: 0 }, normal: { played: 0, won: 0, best: 0 }, hard: { played: 3, won: 1, best: 5 } }), '3 played, 1 won, best 5');
}

function checkPaints() {
  const progress = fresh();
  const opened = [];
  let wins = 0;
  while (opened.length < PAINT_STARS.length - 1 && wins < 50) {
    wins++;
    for (const paint of recordMatch(progress, 'normal', { isWon: true, wrecks: 1 }).newPaints) opened.push(paint);
  }
  report('every colour opens once, in order', same(opened, [1, 2, 3, 4, 5]), `all after ${wins} wins on normal`);
  report('only the first is open at the start', PAINT_STARS.every((_, paint) => isUnlocked(fresh(), paint) === (paint === 0)), `${PAINT_STARS.join(', ')} stars`);
}

function checkSave() {
  const broken = [null, undefined, 5, 'x', [], { stars: -3, level: 'mad', paint: 9, records: 7, settings: [] }, { stars: 1.5, paint: '1', records: { easy: { played: 'a', won: 8, best: null } }, settings: { music: 'loud', shake: 1 } }];
  report('a broken save starts fresh', broken.every((saved) => same(readProgress(saved), fresh())), `${broken.length} kinds`);
  report('a colour without its stars is taken off', readProgress({ stars: 4, paint: 2 }).paint === 0 && readProgress({ stars: 5, paint: 2 }).paint === 2, '4 and 5 of 5 stars');

  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  const progress = fresh();
  recordMatch(progress, 'easy', { isWon: true, wrecks: 6 });
  recordMatch(progress, 'hard', { isWon: true, wrecks: 2 });
  Object.assign(progress, { level: 'hard', paint: 1 });
  Object.assign(progress.settings, { music: 0.3, effects: 0, isMuted: true, shake: 'off', graphics: 'low' });
  saveProgress(progress);
  report('what is saved comes back', same(loadProgress(), progress) && hasPlayed(loadProgress()), `${progress.stars} stars`);
  for (const key of store.keys()) store.set(key, '{"stars":');
  report('a cut-off save does no harm', same(loadProgress(), fresh()), 'starts fresh');
  const refuse = () => { throw new Error('blocked'); };
  globalThis.localStorage = { getItem: refuse, setItem: refuse };
  saveProgress(progress);
  report('blocked storage does no harm', same(loadProgress(), fresh()), 'the game goes on');
}

checkMatches();
checkPaints();
checkSave();
finish();
