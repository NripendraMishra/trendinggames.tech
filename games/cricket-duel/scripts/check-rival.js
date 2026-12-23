// Plays whole matches: people of every skill against the computer at every level: node scripts/check-rival.js
import assert from 'node:assert/strict';
import { LENGTHS, LINES, STYLES } from '../src/bowling.js';
import { FIELDS } from '../src/fields.js';
import { afterBall as scoreBall, battingSide, inningsOf, isInningsOver, isMatchOver, newMatch, nextInnings, resultOf } from '../src/match.js';
import { MIDDLE_OF_METER, SWEEP } from '../src/meter.js';
import { afterBall, canBowl, isOver, newOver } from '../src/over.js';
import { seededRandom } from '../src/random.js';
import { LEVELS, pickBall, pickOver, pickShot, remember } from '../src/rival.js';
import { SHOTS } from '../src/shots.js';
import { BATTERS, batAs, one, playBall } from './bots.js';

/** How a person bowls. hand: seconds by which he stops the meter wrong; tricks: how often he does more than bowl it straight. */
const BOWLERS = { expert: { hand: 0.03, tricks: 0.8 }, average: { hand: 0.06, tricks: 0.5 }, beginner: { hand: 0.13, tricks: 0.2 } };

function bowlAs({ hand, tricks }, over, random) {
  const { moves } = STYLES[over.style];
  const length = one(Object.keys(LENGTHS), random);
  return {
    picks: { style: over.style, line: one(Object.keys(LINES), random), length: canBowl(over, { length }) ? length : 'good', move: random() < tricks ? one(moves, random) : moves[0], speed: random() < tricks * 0.5 ? one(['slower', 'quicker'], random) : 'normal' },
    meter: MIDDLE_OF_METER + ((random() + random() + random() - 1.5) * 2 * hand) / SWEEP,
  };
}

/** One match of 'you', a person, against 'rival', the computer. */
function playMatch({ person, level, overs, isFirst, random }) {
  let match = newMatch({ overs, sides: isFirst ? ['you', 'rival'] : ['rival', 'you'] });
  for (;;) {
    let over = null;
    let field = '';
    let seen = [];
    const isBatting = battingSide(match) === 'you';
    while (!isInningsOver(match)) {
      const innings = inningsOf(match);
      if (!over || isOver(over)) {
        const picked = isBatting ? pickOver({ level, last: over?.style, seen, random }) : { style: one(Object.keys(STYLES).filter((style) => style !== over?.style), random), field: one(Object.keys(FIELDS), random) };
        assert.notEqual(picked.style, over?.style, 'the same style may not bowl two overs in a row');
        over = newOver(picked.style);
        field = picked.field;
      }
      const thrown = isBatting ? pickBall({ level, over, seen, random }) : bowlAs(BOWLERS[person], over, random);
      assert.ok(canBowl(over, thrown.picks) && thrown.picks.style === over.style && STYLES[over.style].moves.includes(thrown.picks.move), 'the computer keeps to the rules');
      const plan = isBatting ? null : pickShot({ level, over, field, innings, seen, random });
      const inPlay = playBall({ over, field, innings, ...thrown, random, bat: (ball) => (plan ? { ...plan, foot: plan.footFor(ball.length) } : batAs(BATTERS[person], ball, random)) });
      over = afterBall(over, inPlay.ball);
      seen = remember(seen, inPlay);
      match = scoreBall(match, inPlay);
    }
    if (isMatchOver(match)) return match;
    match = nextInnings(match);
  }
}

const MANY = 400;
const table = {};
for (const person in BATTERS) for (const level in LEVELS) {
  const random = seededRandom(21);
  const sum = { won: 0, tied: 0, runs: 0, wickets: 0, rivalRuns: 0, rivalWickets: 0, soonOut: 0 };
  for (let i = 0; i < MANY; i++) {
    const match = playMatch({ person, level, overs: 2, isFirst: i % 2 === 0, random });
    const { winner, by, margin } = resultOf(match);
    const mine = match.innings[match.sides.indexOf('you')];
    const its = match.innings[match.sides.indexOf('rival')];
    assert.equal(winner, mine.runs === its.runs ? null : mine.runs > its.runs ? 'you' : 'rival');
    assert.ok(winner === null || (margin > 0 && by === (winner === match.sides[1] ? 'wickets' : 'runs')), JSON.stringify(match));
    sum.won += winner === 'you';
    sum.tied += winner === null;
    if (i % 2 === 0) { // the first innings of each, not cut short by a target
      sum.runs += mine.runs;
      sum.wickets += mine.wickets;
    } else {
      sum.rivalRuns += its.runs;
      sum.rivalWickets += its.wickets;
      sum.soonOut += its.balls < 6;
    }
  }
  const per = (value, many) => Math.round((10 * value) / many) / 10;
  table[`${person} against ${level}`] = { 'wins %': per(100 * sum.won, MANY), 'ties %': per(100 * sum.tied, MANY), 'his runs': per(sum.runs, MANY / 2), 'his wickets': per(sum.wickets, MANY / 2), 'its runs': per(sum.rivalRuns, MANY / 2), 'its wickets': per(sum.rivalWickets, MANY / 2), 'its out in 5 balls %': per(100 * sum.soonOut, MANY / 2) };
}
console.table(table);
const wins = (person, level) => table[`${person} against ${level}`]['wins %'];
for (const person in BATTERS) assert.ok(wins(person, 'easy') > wins(person, 'medium') && wins(person, 'medium') > wins(person, 'hard'), `${person}: each level is harder`);
for (const level in LEVELS) assert.ok(wins('expert', level) > wins('average', level) && wins('average', level) > wins('beginner', level), `${level}: the better one wins more`);

// Hard learns: whoever only drives through the off side gets fewer balls that suit that shot, and more fielders there; on Easy nothing changes
const offDrive = SHOTS.find(({ side, name }) => side === 'off' && name === 'Drive');
const drives = Array.from({ length: 12 }, () => ({ style: 'fast', line: 'off', length: 'full', shot: offDrive, foot: 'front', angle: -37, isUp: false }));
function shareOf(level, seen) {
  const random = seededRandom(4);
  let [suits, offField] = [0, 0];
  for (let i = 0; i < 4000; i++) {
    const { line, length } = pickBall({ level, over: newOver('fast'), seen, random }).picks;
    suits += offDrive.lines.includes(line) && offDrive.lengths.includes(length);
    offField += pickOver({ level, last: null, seen, random }).field === 'offSide';
  }
  return { suits: suits / 4000, offField: offField / 4000 };
}
const [before, after] = [shareOf('hard', []), shareOf('hard', drives)];
console.log(`only off drives against Hard: balls that suit them ${Math.round(before.suits * 100)}% -> ${Math.round(after.suits * 100)}%, off side field ${Math.round(before.offField * 100)}% -> ${Math.round(after.offField * 100)}%`);
assert.ok(after.suits < before.suits * 0.6 && after.offField > before.offField * 1.5, 'Hard learns');
assert.deepEqual(shareOf('easy', []), shareOf('easy', drives), 'Easy does not');

// the end of a match
const hit = (runs, out = null) => ({ ball: { isWide: false, isNoBall: false }, decision: { runs, extras: 0, out }, result: { shot: { name: 'Drive' }, offset: 0.02, kind: 'hit' } });
const score = (match, ...balls) => balls.reduce(scoreBall, match);
const first = score(newMatch({ overs: 2, sides: ['you', 'rival'] }), hit(4), hit(1), hit(0, 'bowled'), hit(0, 'lbw'));
assert.ok(isInningsOver(first) && !isMatchOver(first), 'all out after two wickets');
const chase = nextInnings(first);
assert.deepEqual([inningsOf(chase).target, battingSide(chase)], [6, 'rival']);
const caughtUp = score(chase, hit(4), hit(1));
assert.ok(!isMatchOver(caughtUp), 'level is not won');
assert.deepEqual(resultOf(score(caughtUp, hit(1))), { winner: 'rival', by: 'wickets', margin: 2, ballsLeft: 9 });
assert.equal(resultOf(score(caughtUp, hit(0, 'bowled'), hit(0, 'bowled'))).winner, null, 'a tie');
assert.deepEqual(resultOf(score(chase, hit(4), hit(0, 'bowled'), hit(0, 'caught'))), { winner: 'you', by: 'runs', margin: 1, ballsLeft: 0 });
assert.equal(score(caughtUp, hit(6)).best.side, 'rival');
console.log('rival ok');
