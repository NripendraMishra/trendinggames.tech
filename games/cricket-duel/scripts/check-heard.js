// Thousands of balls: is the right thing heard of each, and in time? node scripts/check-heard.js
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { STYLES } from '../src/bowling.js';
import { FIELDS } from '../src/fields.js';
import { playCues, verdictCues } from '../src/heard.js';
import { newOver } from '../src/over.js';
import { restsAt } from '../src/pace.js';
import { seededRandom } from '../src/random.js';
import { pickBall } from '../src/rival.js';
import { bowlFrom } from '../src/room.js';
import { BATTERS, batAs, one } from './bots.js';

const BALLS = 12000;
const random = seededRandom(5);
const counts = {};
let gasps = 0;
for (let i = 0; i < BALLS; i++) {
  const over = newOver(one(Object.keys(STYLES), random));
  const { picks, meter } = pickBall({ level: 'medium', over, seen: [], random });
  const inPlay = bowlFrom({ seed: i + 1, over, field: one(Object.keys(FIELDS), random), isFreeHit: random() < 0.1, picks, meter: random() < 0.15 ? random() : meter });
  if (random() < 0.9) {
    const { shot, foot, offset } = batAs(one(Object.values(BATTERS), random), inPlay.ball, random);
    inPlay.press({ shot, foot, second: inPlay.perfectAt + offset });
  }
  const { ball, decision, fate, isHit, knownAt, playsAt } = inPlay;
  const early = playCues(inPlay);
  const late = verdictCues(inPlay);
  const all = [...early, ...late];
  const has = (name) => all.some((cue) => cue.name === name);
  const what = JSON.stringify({ i, all, decision });
  for (const { name, at, loudness } of all) {
    assert.ok(existsSync(new URL(`../public/sounds/${name}.mp3`, import.meta.url)), `no file for ${name}`);
    assert.ok(at > 0 && at < restsAt(inPlay) - 0.4 && loudness > 0 && loudness <= 1, `${name} too late: ${what}`);
    counts[name] = (counts[name] ?? 0) + 1;
  }
  assert.ok(late.every(({ at }) => at >= knownAt), `told too early: ${what}`);
  assert.equal(all.filter(({ name }) => ['bat-hard', 'bat-soft', 'edge'].includes(name)).length, isHit ? 1 : 0, what);
  assert.equal(has('stumps'), fate?.kind === 'bowled', what);
  assert.equal(has('pads'), fate?.kind === 'pads' || fate?.kind === 'body', what);
  assert.equal(has('out'), Boolean(decision.out), what);
  assert.equal(has('wicket'), Boolean(decision.out), what);
  assert.equal(has('six'), !decision.out && decision.runs === 6, what);
  assert.equal(has('four'), !decision.out && decision.runs >= 4 && decision.runs < 6, what);
  assert.equal(has('no-ball'), ball.isNoBall, what);
  assert.equal(has('wide'), ball.isWide && !ball.isNoBall, what);
  if (decision.out === 'lbw') assert.ok(has('appeal'), what);
  const bounce = all.find(({ name }) => name === 'bounce');
  assert.ok(!bounce || bounce.at < playsAt, what);
  if (has('ohhh')) gasps++;
}
console.log(`sounds ok: ${BALLS} balls; heard in an over of 6: ${Object.entries(counts).map(([name, n]) => `${name} ${((n * 6) / BALLS).toFixed(2)}`).join(', ')}`);
