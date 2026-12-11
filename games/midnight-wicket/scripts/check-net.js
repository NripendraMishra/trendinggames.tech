// Checks 2 Player online play end to end on this machine: a real server (any free port) and pages that run the real
// page code (online.js + online-duel.js) 60 times a second, with bots that bowl and bat. Several pairs play at once,
// each on its own network: no lag, a normal phone's lag, a very slow one (longer than the bowler's head start), a
// friend's room by code, a player who leaves mid-duel, a bowler who never picks, and no server at all.
// Run: npm run check-net   (about 3 minutes: whole duels at real speed)
import { startServer } from '../server/index.js';
import { PATH, PICK_TIME, PICK_SLACK } from '../src/protocol.js';
import { connect } from '../src/online.js';
import { createOnlineDuel, quickMatch, createRoom, joinRoom, pick, tap, canPick, isBatting, frame } from '../src/online-duel.js';
import { timesOf, SWING_LEAD } from '../src/sim.js';
import { TRICK_NAMES, LENGTH_NAMES } from '../src/duel.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clock = () => performance.now() / 1000;
const NativeSocket = globalThis.WebSocket;

const server = await startServer(0);
const url = `ws://127.0.0.1:${server.port}${PATH}`;
const finished = []; // duels the server finished, kept before their rooms close
const watcher = setInterval(() => {
  for (const room of server.lobby.rooms.values()) if (room.state === 'over' && !finished.includes(room.duel)) finished.push(room.duel);
}, 50);

const SCENARIOS = {
  noLag: () => wholeDuel('no lag, quick match', { lag: 0, spread: 0 }, true),
  phoneLag: () => wholeDuel('lag 60–120 ms each way', { lag: 60, spread: 60 }),
  slowLag: () => wholeDuel('lag 350 ms each way (round trip longer than the head start)', { lag: 350, spread: 0 }),
  friendRoom,
  playerLeaves,
  bowlerNeverPicks,
  noServer,
};
// npm run check-net -- --only playerLeaves   runs one scenario
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
await Promise.all(Object.entries(SCENARIOS).filter(([name]) => !only || name === only).map(([, run]) => run()));
clearInterval(watcher);
await server.close();
process.exit(failed ? 1 : 0);

// ---------- scenarios ----------

// The scenarios run at once on one server, so only one of them uses the quick match (two scenarios' pages would
// otherwise be matched with each other); the others meet by a private room code.
async function pairUp(p, q, isQuick = false) {
  if (isQuick) {
    quickMatch(p.od);
    await p.until('waiting');
    quickMatch(q.od);
  } else {
    createRoom(p.od);
    const { code } = await p.until('waiting');
    joinRoom(q.od, code);
  }
  await Promise.all([p.until('start'), q.until('start')]);
}

async function wholeDuel(name, net, isQuick) {
  const [p, q] = [openPage(net), openPage(net)];
  await pairUp(p, q, isQuick);
  await Promise.all([p.until('duelOver', 400), q.until('duelOver', 400)]);
  const [a, b] = [p.od.duel, q.od.duel];
  const serverDuel = finished.find((d) => sameJSON(d.innings, a.innings));
  check(sameJSON(a, b) && !!serverDuel && sameJSON(serverDuel, a), `${name}: both pages end with the server's duel (${a.innings.map((i) => `${i.runs}/${i.wickets} in ${i.balls}`).join(' vs ')})`);
  const fixes = [...p.events, ...q.events].filter((e) => e.type === 'corrected');
  check(fixes.length === 0, `${name}: every ball on both screens did what the server said (${p.holds + q.holds} holds on the bowler's screen)`);
  [p, q].forEach((page) => page.close());
}

async function friendRoom() {
  const [host, friend] = [openPage(), openPage()];
  createRoom(host.od);
  const { code } = await host.until('waiting');
  joinRoom(friend.od, code.toLowerCase());
  await Promise.all([host.until('start'), friend.until('start')]);
  check(host.od.you !== friend.od.you, `friend room: the friend joins with code ${code}`);
  await Promise.all([host.until('counted', 30), friend.until('counted', 30)]);
  check(sameJSON(host.od.duel, friend.od.duel), 'friend room: the first ball counts the same on both pages');
  [host, friend].forEach((page) => page.close());
}

async function playerLeaves() {
  const [p, q] = [openPage(), openPage()];
  await pairUp(p, q);
  await p.until('counted', 30);
  await wait(500);
  q.close();
  const over = await p.until('duelOver', 10);
  check(over.winner === p.od.you && over.reason === 'left' && p.od.phase === 'over', 'a player leaves mid-duel: the other page shows a win');
  await wait(400);
  check(q.od.phase === 'gone' && q.events.some((e) => e.type === 'lost'), 'the page that closed knows it is gone');
  p.close();
}

async function bowlerNeverPicks() {
  const [p, q] = [openPage({}, { isLazyBowler: true }), openPage({}, { isLazyBowler: true })];
  await pairUp(p, q);
  const startedAt = clock();
  await p.until('ball', 30);
  const took = clock() - startedAt;
  check(took > PICK_TIME && took < 3 + PICK_TIME + PICK_SLACK + 1, `a bowler who never picks: the server bowls for them after ${took.toFixed(1)} s`);
  [p, q].forEach((page) => page.close());
}

async function noServer() {
  const page = openPage({}, { url: 'ws://127.0.0.1:9/nothing' });
  quickMatch(page.od);
  await page.until('lost', 10);
  check(page.od.phase === 'gone', 'no server: the page learns it at once (it can offer the computer ghost)');
}

// ---------- a page with a bot ----------

/**
 * A page: the real duel copy and socket, its own 60-a-second loop, a bot that bowls at random and bats with some
 * error, and a network with `lag` ms each way plus up to `spread` more (messages stay in order, as over TCP).
 */
function openPage({ lag = 0, spread = 0 } = {}, { isLazyBowler = false, url: pageUrl = url } = {}) {
  const page = { od: createOnlineDuel(), events: [], holds: 0, plan: null, planFor: null };
  globalThis.WebSocket = laggySocket(lag, spread);
  page.conn = connect(pageUrl, page.od, clock);
  globalThis.WebSocket = NativeSocket;
  const random = Math.random;
  let wasHeld = false;
  page.loop = setInterval(() => {
    const now = clock();
    const { od } = page;
    if (canPick(od) && !isLazyBowler) pick(od, TRICK_NAMES[Math.floor(random() * 5)], LENGTH_NAMES[Math.floor(random() * 3)]);
    const ball = od.ball;
    if (isBatting(od) && ball && ball.innings.phase === 'runup' && page.planFor !== ball.no) {
      // a so-so batter: aims at the real moment with a wide error, so there are wickets and boundaries
      page.plan = timesOf(ball.innings.delivery).contact - SWING_LEAD + gauss(random) * 0.12;
      page.planFor = ball.no;
    }
    if (isBatting(od) && ball && ball.no === page.planFor && ball.innings.phase === 'flight' && ball.innings.t >= page.plan) tap(od);
    const stepsBefore = ball?.steps;
    frame(od, now);
    const isHeld = !!ball && od.ball === ball && ball.steps === stepsBefore && ball.innings.phase === 'flight' && now > ball.startAt;
    if (isHeld && !wasHeld) page.holds++;
    wasHeld = isHeld;
    page.events.push(...od.events);
    od.events.length = 0;
    page.conn.flush();
  }, 1000 / 60);
  page.until = async (type, seconds = 30) => {
    const until = clock() + seconds;
    while (clock() < until) {
      const found = page.events.find((e) => e.type === type);
      if (found) return found;
      await wait(25);
    }
    throw new Error(`no '${type}' event within ${seconds} s`);
  };
  page.close = () => {
    clearInterval(page.loop);
    page.conn.close();
    // the close event still reaches the duel copy: keep moving its events
    setTimeout(() => page.events.push(...page.od.events.splice(0)), 300);
  };
  return page;
}

/** A WebSocket class whose messages take `lag` (+ up to `spread`) ms each way, in order. */
function laggySocket(lag, spread) {
  if (!lag && !spread) return NativeSocket;
  return class extends NativeSocket {
    constructor(...args) {
      super(...args);
      const later = inOrder(lag, spread);
      const sendNow = super.send.bind(this);
      this.send = (data) => later(() => this.readyState === NativeSocket.OPEN && sendNow(data));
      this.addEventListener('message', (event) => later(() => this.onLaggyMessage?.(event)));
    }
    set onmessage(handler) {
      this.onLaggyMessage = handler;
    }
    get onmessage() {
      return this.onLaggyMessage;
    }
  };
}

function inOrder(lag, spread) {
  let lastAt = 0;
  return (fn) => {
    lastAt = Math.max(lastAt, Date.now() + lag + Math.random() * spread);
    setTimeout(fn, lastAt - Date.now());
  };
}

function sameJSON(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function gauss(random) {
  return Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
}
