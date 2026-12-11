// Checks the computer ghost (src/local-room.js + src/duel-bot.js) with no browser: a bot player plays whole duels
// against it through the real page code (online-duel.js) on a fake clock, 60 frames a second.
// 1. every duel ends, both innings are played (or the chase ends it), no ball on screen differs from the verdict,
// 2. a rematch starts a new duel,
// 3. the ghost is a fair opponent: a casual player wins some and loses some.
// usage: npm run check-ghost [-- --n 40]
import { createOnlineDuel, quickMatch, canPick, pick, isBatting, tap, askAgain, frame } from '../src/online-duel.js';
import { connectGhost } from '../src/local-room.js';
import { botChoice } from '../src/duel-bot.js';
import { timesOf, SWING_LEAD } from '../src/sim.js';

const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 40;
const FRAME = 1 / 60;
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};

const random = mulberry(11);
let wins = 0;
let ties = 0;
let corrections = 0;
let unfinished = 0;
let shortDuels = 0;
for (let i = 0; i < N; i++) {
  const page = openPage();
  const end = page.playUntil('duelOver', 600);
  if (!end) unfinished++;
  else {
    if (end.winner === page.od.you) wins++;
    if (end.winner === null) ties++;
    if (page.od.duel.innings.length < 2) shortDuels++;
  }
  corrections += page.events.filter((e) => e.type === 'corrected').length;
  if (i === 0) {
    askAgain(page.od);
    check(!!page.playUntil('start', 10), 'rematch: a new duel starts once you ask (the ghost always wants one)');
  }
  page.close();
}
check(unfinished === 0, `every duel ends (${N - unfinished}/${N})`);
check(shortDuels === 0, 'every duel has two innings');
check(corrections === 0, `every ball on screen did what the verdict said (${corrections} corrected)`);
const winShare = wins / N;
check(winShare >= 0.3 && winShare <= 0.7, `a casual player wins ${Math.round(winShare * 100)}% against the ghost (want 30-70%), ${ties} ties`);
process.exit(failed ? 1 : 0);

/** A page with a casual player: it bowls at random and bats with a wide timing error. */
function openPage() {
  let clock = 0;
  const od = createOnlineDuel();
  quickMatch(od);
  const conn = connectGhost(od, () => clock, random);
  const page = { od, events: [] };
  let plan = null;
  let planFor = null;
  page.playUntil = (type, seconds) => {
    const until = clock + seconds;
    while (clock < until) {
      clock += FRAME;
      if (canPick(od)) {
        const { trick, length } = botChoice(random);
        pick(od, trick, length);
      }
      const ball = od.ball;
      if (isBatting(od) && ball && ball.innings.phase === 'runup' && planFor !== ball.no) {
        plan = timesOf(ball.innings.delivery).contact - SWING_LEAD + gauss(random) * 0.085; // check-duel's casual batter
        planFor = ball.no;
      }
      if (isBatting(od) && ball && ball.no === planFor && ball.innings.phase === 'flight' && ball.innings.t >= plan) tap(od);
      frame(od, clock);
      conn.flush();
      const fresh = od.events.splice(0);
      page.events.push(...fresh);
      const found = fresh.find((e) => e.type === type);
      if (found) return found;
    }
    return null;
  };
  page.close = () => conn.close();
  return page;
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
