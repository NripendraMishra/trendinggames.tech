// Checks the 2 Player rules (src/duel.js) with no server and no page:
// 1. the server's replay of a ball (resolveBall) always gives the result the batter's page saw,
// 2. the duel's rules: innings end on wickets / overs / a passed target, roles swap, a tie, a player leaving,
// 3. balance: every length can be worth bowling (none always best or always worst), and a better batter wins more.
// usage: npm run check-duel [-- --n 400]
import { createDuel, createBall, resolveBall, recordBall, leave, batterOf, targetOf, DUEL, TRICK_NAMES, LENGTH_NAMES } from '../src/duel.js';
import { step, swing, swingCode, timesOf, SWING_LEAD } from '../src/sim.js';
import { BALLS_PER_OVER } from '../src/match.js';

const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 400;
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};

// batters, as in check-match: spread of their timing (s), and how often each trick fools them
const BATTERS = {
  casual: { sigma: 0.085, fooledBy: { vanish: 0.45, twin: 0.4, stall: 0.45, hands: 0.45, swing: 0.15 } },
  good: { sigma: 0.05, fooledBy: { vanish: 0.18, twin: 0.15, stall: 0.18, hands: 0.18, swing: 0.05 } },
};

checkAgreement();
checkRules();
checkBalance();
process.exit(failed ? 1 : 0);

// ---------- 1. the page and the server agree ----------

function checkAgreement() {
  const random = mulberry(7);
  let same = 0;
  const kinds = {};
  for (let i = 0; i < N * 5; i++) {
    const seed = Math.floor(random() * 2 ** 31);
    const choice = randomChoice(random);
    const over = Math.floor(random() * DUEL.overs);
    // a mix of batters: good, wild, early (in the run-up) and none at all
    const style = random();
    const batter = style < 0.6 ? BATTERS.good : { sigma: 0.25, fooledBy: {} };
    const tap = style < 0.85 ? 'aim' : style < 0.93 ? 'early' : 'none';
    const seen = playOnPage(seed, choice, over, batter, tap, random);
    const verdict = resolveBall(seed, choice, over, seen.code);
    if (verdict.kind === seen.result.kind && verdict.runs === seen.result.runs && verdict.isOut === seen.result.isOut) same++;
    kinds[seen.result.kind] = (kinds[seen.result.kind] || 0) + 1;
  }
  check(same === N * 5, `server replay = page result on ${same}/${N * 5} balls ${JSON.stringify(kinds)}`);
}

/** The batter's page: steps the ball 120 times a second and taps when its batter means to. */
function playOnPage(seed, choice, over, batter, tap, random) {
  const ball = createBall(seed, choice, over);
  let plan = null;
  while (!ball.result) {
    if (ball.phase === 'runup' && plan === null) plan = tap === 'aim' ? plannedTap(batter, ball.delivery, random) : tap === 'early' ? ball.t + 0.3 : Infinity;
    if (tap === 'early' && ball.phase === 'runup' && ball.t >= plan) swing(ball);
    if (tap === 'aim' && ball.phase === 'flight' && ball.t >= plan) swing(ball);
    step(ball);
  }
  return { result: ball.result, code: swingCode(ball) };
}

// ---------- 2. the rules ----------

function checkRules() {
  const out = { kind: 'bowled', runs: 0, isOut: true };
  const four = { kind: 'four', runs: 4, isOut: false };
  const dot = { kind: 'dot', runs: 0, isOut: false };

  let duel = createDuel(1);
  for (let i = 0; i < DUEL.wickets; i++) recordBall(duel, out);
  check(duel.innings.length === 2 && batterOf(duel) === 0 && targetOf(duel) === 1, 'innings 1 ends at 3 wickets; player 0 bats, target 1');

  duel = createDuel(0);
  for (let i = 0; i < DUEL.overs * BALLS_PER_OVER; i++) recordBall(duel, i < 5 ? four : dot);
  check(duel.innings.length === 2 && targetOf(duel) === 21, 'innings 1 ends after 3 overs (18 balls); target = runs + 1');
  for (let i = 0; i < 5; i++) recordBall(duel, four);
  check(duel.status === 'play', 'level on runs (20 of 21): the chase goes on');
  recordBall(duel, four);
  check(duel.status === 'over' && duel.winner === 1 && duel.reason === 'runs' && duel.innings[1].balls === 6, 'the chase ends the ball the target is passed; the chaser wins');

  duel = createDuel(0);
  recordBall(duel, four);
  for (let i = 0; i < DUEL.wickets; i++) recordBall(duel, out);
  recordBall(duel, four);
  for (let i = 0; i < DUEL.wickets; i++) recordBall(duel, out);
  check(duel.status === 'over' && duel.winner === null && duel.reason === 'tie', 'same runs = a tie, no winner');

  duel = createDuel(0);
  recordBall(duel, four);
  for (let i = 0; i < DUEL.wickets; i++) recordBall(duel, out);
  for (let i = 0; i < DUEL.wickets - 1; i++) recordBall(duel, out);
  check(duel.status === 'play', 'innings 2 two down short of the target: the chase goes on');
  recordBall(duel, out);
  check(duel.status === 'over' && duel.winner === 0 && duel.reason === 'runs', 'all out short of the target: the side that batted first wins');

  duel = createDuel(0);
  recordBall(duel, four);
  leave(duel, 0);
  check(duel.status === 'over' && duel.winner === 1 && duel.reason === 'left', 'a player leaves: the other wins');
  recordBall(duel, four);
  check(duel.innings[0].runs === 4, 'nothing counts after the duel is over');
}

// ---------- 3. balance ----------

function checkBalance() {
  const random = mulberry(99);
  // a ball's worth swings a lot (a six or a wicket), so a length needs thousands of balls to measure it to ±0.05
  const balls = N * 10;
  console.log('\nruns per ball / share out, by length (each batter faces every trick equally):');
  for (const [name, batter] of Object.entries(BATTERS)) {
    const rows = LENGTH_NAMES.map((length) => {
      let runs = 0;
      let outs = 0;
      for (let i = 0; i < balls; i++) {
        const choice = { trick: TRICK_NAMES[i % TRICK_NAMES.length], length };
        const seen = playOnPage(Math.floor(random() * 2 ** 31), choice, i % DUEL.overs, batter, 'aim', random);
        runs += seen.result.runs;
        if (seen.result.isOut) outs++;
      }
      // what a ball of this length is worth to the bowler: runs given away, and a wicket counted as 8 runs saved
      // (3 wickets in 18 balls: a wicket ends about a third of an innings)
      const cost = runs / balls - (8 * outs) / balls;
      return { length, runsPerBall: runs / balls, outShare: outs / balls, cost };
    });
    for (const r of rows) console.log(`  ${name.padEnd(7)} ${r.length.padEnd(6)} ${r.runsPerBall.toFixed(2)} runs/ball  ${(r.outShare * 100).toFixed(1).padStart(5)}% out  bowler's cost ${r.cost.toFixed(2)}`);
    const costs = rows.map((r) => r.cost);
    const spread = Math.max(...costs) - Math.min(...costs);
    check(spread < 0.6, `${name}: no length is far better than the others (bowler's cost spread ${spread.toFixed(2)} < 0.6)`);
  }
  checkWinner(random);
}

/** Whole duels, good batter vs casual batter, both bowling at random: the good one should win most. */
function checkWinner(random) {
  let goodWins = 0;
  let ties = 0;
  for (let i = 0; i < N; i++) {
    const duel = createDuel(i % 2);
    const bats = [BATTERS.good, BATTERS.casual];
    while (duel.status === 'play') {
      const choice = randomChoice(random);
      const over = Math.floor(duel.innings[duel.innings.length - 1].balls / BALLS_PER_OVER);
      recordBall(duel, playOnPage(Math.floor(random() * 2 ** 31), choice, over, bats[batterOf(duel)], 'aim', random).result);
    }
    if (duel.winner === 0) goodWins++;
    if (duel.winner === null) ties++;
  }
  const share = goodWins / N;
  check(share >= 0.65 && share <= 0.97, `good vs casual: good wins ${(share * 100).toFixed(0)}% (want 65-97%), ties ${ties}`);
}

// ---------- helpers ----------

function randomChoice(random) {
  return { trick: TRICK_NAMES[Math.floor(random() * TRICK_NAMES.length)], length: LENGTH_NAMES[Math.floor(random() * LENGTH_NAMES.length)] };
}

function plannedTap(bot, delivery, random) {
  const real = timesOf(delivery);
  let aim = real.contact;
  if (random() < (bot.fooledBy[delivery.trick] ?? 0)) {
    if (delivery.trick === 'twin') aim = delivery.contactT / delivery.params.fakeRate;
    else if (delivery.trick === 'vanish') aim += gauss(random) * 0.12;
    else aim = delivery.contactT;
  }
  return aim - SWING_LEAD + gauss(random) * bot.sigma;
}

function gauss(random) {
  return Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
