// Checks the 2 Player server: first its rooms with no network (fake players, a fake clock): matching by quick match and
// by code, the ball clock (gaps, the bowler's time limit, a swing that never comes), who may send what, a whole duel,
// rematch, leaving, the room cap. Then the real server over WebSockets on a free port: two pages play balls, bad and
// oversized messages, a page that closes, a page that goes silent, /health.
// Run: npm run check-room
import WebSocket from 'ws';
import { createLobby, quickMatch, createPrivate, joinByCode, bowl, swing, askAgain, leaveRoom, tick } from '../server/rooms.js';
import { startServer } from '../server/index.js';
import { resolveBall, batterOf, bowlerOf } from '../src/duel.js';
import { PATH, PICK_TIME, PICK_SLACK, BALL_GAP, WICKET_GAP, BREAK_GAP, SWING_TIMEOUT } from '../src/protocol.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const START_GAP = 3;

/** A fake page: keeps every message it gets. */
const fakePlayer = (name) => ({ name, room: null, got: [], send(msg) { this.got.push(msg); } });
const last = (p, type) => [...p.got].reverse().find((m) => m[0] === type);
const count = (p, type) => p.got.filter((m) => m[0] === type).length;
const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two players in a started duel; returns them as [batter, bowler] too. */
function startedPair(lobby, now = 0) {
  const a = fakePlayer('a');
  const b = fakePlayer('b');
  quickMatch(lobby, a, now);
  quickMatch(lobby, b, now);
  const room = a.room;
  const batter = room.players[batterOf(room.duel)];
  const bowler = room.players[bowlerOf(room.duel)];
  return { a, b, room, batter, bowler };
}

matching();
ballClock();
wholeDuel();
rematchAndLeaving();
await realServer();
process.exit(failed ? 1 : 0);

// ---------- matching ----------

function matching() {
  const lobby = createLobby(seeded(1));
  const [a, b, c] = ['a', 'b', 'c'].map(fakePlayer);
  quickMatch(lobby, a, 0);
  check(sameJSON(last(a, 'waiting'), ['waiting', null]) && lobby.rooms.size === 1, 'quick match alone: waiting (no code shown)');
  quickMatch(lobby, b, 1);
  const sa = last(a, 'start');
  const sb = last(b, 'start');
  check(sa && sb && sa[1] === 0 && sb[1] === 1 && sa[2] === sb[2], 'the next quick player joins: both get start, you = 0 / 1, the same first batter');
  quickMatch(lobby, c, 2);
  check(last(c, 'waiting') && lobby.rooms.size === 2 && c.room !== a.room, 'a third quick player waits in a new room');
  quickMatch(lobby, a, 3);
  check(count(a, 'start') === 1 && count(a, 'waiting') === 1, 'a player already in a room cannot ask again');

  const host = fakePlayer('host');
  const friend = fakePlayer('friend');
  const stranger = fakePlayer('stranger');
  createPrivate(lobby, host);
  const code = last(host, 'waiting')[1];
  check(typeof code === 'string' && code.length === 4, `a private room gives its code (${code})`);
  joinByCode(lobby, friend, 'ZZZZ', 4);
  check(last(friend, 'nocode') && !friend.room, 'a wrong code: nocode');
  joinByCode(lobby, friend, c.room.code, 4);
  check(count(friend, 'nocode') === 2 && !friend.room, "a quick room's code cannot be joined");
  joinByCode(lobby, friend, ` ${code.toLowerCase().slice(0, 2)} ${code.toLowerCase().slice(2)}`, 5);
  check(last(friend, 'start') && last(host, 'start') && friend.room === host.room, 'the friend joins with the code typed in lower case with spaces');
  joinByCode(lobby, stranger, code, 6);
  check(last(stranger, 'nocode'), 'a full room: nocode');
  quickMatch(lobby, stranger, 6);
  check(stranger.room === c.room && last(c, 'start'), 'private rooms never take quick players; the waiting quick player gets them');

  const small = createLobby(seeded(2), 1);
  const [p, q] = ['p', 'q'].map(fakePlayer);
  createPrivate(small, p);
  createPrivate(small, q);
  check(last(q, 'full') && !q.room, 'no room left: full');
  leaveRoom(small, p);
  check(small.rooms.size === 0, 'the host leaves a waiting room: it closes');
  quickMatch(small, q, 0);
  leaveRoom(small, q);
  check(small.rooms.size === 0 && small.quickRoom === null, 'a quick waiter cancels: the room closes and no one is sent to it');
}

// ---------- the ball clock ----------

function ballClock() {
  const lobby = createLobby(seeded(3));
  const { room, batter, bowler } = startedPair(lobby, 0);
  bowl(batter, 'swing', 'full', 0);
  check(room.pick === null, 'the batter cannot bowl');
  bowl(bowler, 'fireball', 'full', 0);
  bowl(bowler, 'swing', 'yorker', 0);
  check(room.pick === null, 'an unknown trick or length is ignored');
  bowl(bowler, 'vanish', 'short', 1);
  check(count(bowler, 'ball') === 0, 'a pick before the toss card is over waits');
  tick(lobby, START_GAP - 0.1);
  check(count(bowler, 'ball') === 0, '…still waiting just before');
  tick(lobby, START_GAP);
  const ball = last(batter, 'ball');
  check(ball && sameJSON(ball, last(bowler, 'ball')) && ball[1] === 1 && ball[3] === 'vanish' && ball[4] === 'short', 'then both get the same ball (no. 1, vanish, short)');
  bowl(bowler, 'swing', 'full', START_GAP);
  check(room.pick === null, 'no pick while a ball is in play');

  swing(bowler, 1, 0.5, 4);
  swing(batter, 2, 0.5, 4);
  swing(batter, 1, 'sideways', 4);
  check(room.ball !== null, "the bowler's swing, a wrong ball number and a bad swing code are ignored");
  swing(batter, 1, 0.6, 5);
  const result = last(bowler, 'result');
  const truth = resolveBall(ball[2], { trick: 'vanish', length: 'short' }, 0, 0.6);
  check(result && sameJSON(result, last(batter, 'result')) && result[2] === 0.6 && result[3] === truth.kind && result[4] === truth.runs, `the batter's swing: both get the server's verdict (${result?.[3]})`);
  swing(batter, 1, 0.7, 5);
  check(count(batter, 'result') === 1, 'a second swing for the same ball is ignored');

  // the bowler does not pick: the server picks once the time is up
  const gap = BALL_GAP + (truth.isOut ? WICKET_GAP : 0);
  tick(lobby, 5 + gap + PICK_TIME + PICK_SLACK - 0.1);
  check(count(batter, 'ball') === 1, 'no pick: nothing before the time is up');
  tick(lobby, 5 + gap + PICK_TIME + PICK_SLACK);
  check(count(batter, 'ball') === 2, 'no pick: the server bowls a random pick when the time is up');

  // the batter's page never answers: no swing
  const sentAt = 5 + gap + PICK_TIME + PICK_SLACK;
  tick(lobby, sentAt + SWING_TIMEOUT - 0.1);
  check(count(batter, 'result') === 1, 'no swing message: the server waits…');
  tick(lobby, sentAt + SWING_TIMEOUT);
  check(count(batter, 'result') === 2 && last(batter, 'result')[2] === null, `…and after ${SWING_TIMEOUT} s counts no swing`);

  // a wicket and the innings break lengthen the gap before the next ball
  const lobby2 = createLobby(seeded(4));
  const pair = startedPair(lobby2, 0);
  let now = START_GAP;
  let sawWicketGap = false;
  let sawBreakGap = false;
  while (pair.room.duel.innings.length === 1) {
    const bowlerNow = pair.room.players[bowlerOf(pair.room.duel)];
    bowl(bowlerNow, 'swing', 'full', now);
    tick(lobby2, now);
    const no = pair.room.ball.no;
    swing(pair.room.players[batterOf(pair.room.duel)], no, 'early', now + 4);
    const res = last(pair.a, 'result');
    const isBreak = pair.room.duel.innings.length === 2;
    const expected = BALL_GAP + (res[5] ? WICKET_GAP : 0) + (isBreak ? BREAK_GAP : 0);
    if (Math.abs(pair.room.nextBallAt - (now + 4) - expected) > 1e-9) check(false, `gap after ${res[3]} is ${expected}`);
    if (res[5]) sawWicketGap = true;
    if (isBreak) sawBreakGap = true;
    now = pair.room.nextBallAt;
  }
  check(sawWicketGap && sawBreakGap, `the gap after a ball: ${BALL_GAP} s, +${WICKET_GAP} s after a wicket, +${BREAK_GAP} s at the innings break`);
}

// ---------- a whole duel ----------

function wholeDuel() {
  const lobby = createLobby(seeded(5));
  const random = seeded(6);
  const { a, b, room } = startedPair(lobby, 0);
  let now = 0;
  let guard = 0;
  while (room.state === 'playing' && guard++ < 200) {
    now += 0.5;
    tick(lobby, now);
    if (!room.ball && !room.pick) bowl(room.players[bowlerOf(room.duel)], 'stall', ['full', 'good', 'short'][guard % 3], now);
    if (room.ball && random() < 0.3) swing(room.players[batterOf(room.duel)], room.ball.no, random() < 0.3 ? null : 0.3 + random() * 1.2, now);
  }
  const [first, second] = room.duel.innings;
  check(room.state === 'over' && room.duel.status === 'over', `a whole duel ends (${first.runs}/${first.wickets} vs ${second.runs}/${second.wickets}, winner ${room.duel.winner}, ${room.duel.reason})`);
  const play = (p) => p.got.filter((m) => m[0] === 'ball' || m[0] === 'result');
  check(play(a).length > 0 && sameJSON(play(a), play(b)), 'both pages got the very same balls and results');
  check(count(a, 'result') === first.balls + second.balls, 'one result per ball counted');
}

// ---------- rematch and leaving ----------

function rematchAndLeaving() {
  const lobby = createLobby(seeded(7));
  const { a, b, room } = startedPair(lobby, 0);
  askAgain(a, 1);
  check(count(a, 'start') === 1, 'no rematch while the duel is on');
  room.state = 'over';
  room.duel.status = 'over';
  askAgain(a, 1);
  check(count(a, 'start') === 1, 'one asks for a rematch: wait for the other');
  askAgain(b, 2);
  check(count(a, 'start') === 2 && count(b, 'start') === 2 && room.state === 'playing' && room.duel.innings[0].runs === 0, 'both ask: a new duel starts');

  leaveRoom(lobby, a);
  check(last(b, 'left') && room.duel.winner === 1 && room.duel.reason === 'left' && room.state === 'over', 'a player leaves mid-duel: the other is told and wins');
  askAgain(b, 3);
  check(count(b, 'start') === 2, 'no rematch with a player gone');
  leaveRoom(lobby, b);
  check(lobby.rooms.size === 0, 'the last player leaves: the room closes');
}

// ---------- the real server ----------

async function realServer() {
  const server = await startServer(0, { silentLimit: 1.5 });
  const url = `ws://127.0.0.1:${server.port}${PATH}`;
  const health = await fetch(`http://127.0.0.1:${server.port}/health`).then((r) => r.text());
  check(health.startsWith('ok'), `/health answers (${health})`);

  const [p, q] = await Promise.all([openPage(url), openPage(url)]);
  p.say(['quick']);
  await p.until('waiting');
  q.say(['quick']);
  const [sp, sq] = await Promise.all([p.until('start'), q.until('start')]);
  check(sp[1] !== sq[1] && sp[2] === sq[2], 'two pages over WebSockets are matched');
  const bowlerPage = sp[1] === sp[2] ? q : p;
  const batterPage = bowlerPage === p ? q : p;
  bowlerPage.say(['bowl', 'twin', 'good']);
  const [bp, bq] = await Promise.all([p.until('ball', 6000), q.until('ball', 6000)]);
  check(sameJSON(bp, bq) && bp[3] === 'twin', 'the pick comes back to both as the same ball');
  batterPage.say(['swing', bp[1], null]);
  const [rp, rq] = await Promise.all([p.until('result'), q.until('result')]);
  check(sameJSON(rp, rq), `the result reaches both (${rp[3]})`);

  p.say(['ping', 12.5]);
  await wait(300);
  check(p.got.some((m) => m[0] === 'pong' && m[1] === 12.5), 'ping → pong with the same time');
  p.raw('not json');
  p.raw(JSON.stringify(['hack', 1]));
  p.raw(JSON.stringify(['bowl', 'x'.repeat(300)]));
  await wait(200);
  check(p.isClosed, 'an oversized message closes that page');
  check(last(q, 'left'), 'the other page is told: left');

  const r = await openPage(url);
  r.say(['create']);
  const [, code] = await r.until('waiting');
  const s = await openPage(url);
  s.say(['join', code]);
  await s.until('start');
  const silent = s;
  silent.isSilent = true; // says nothing from now on
  await wait(2500);
  check(silent.isClosed, 'a page silent past the limit is dropped by the server');
  check(!r.isClosed && last(r, 'left'), 'its opponent, still pinging, stays and is told: left');
  for (const page of [q, r]) page.close();
  await wait(200);
  check(server.lobby.rooms.size === 0, 'every page gone: no rooms left');
  await server.close();
}

function openPage(url) {
  return new Promise((resolve) => {
    const socket = new WebSocket(url);
    const page = {
      got: [],
      isClosed: false,
      isSilent: false, // a live page pings every second (the server drops silent ones)
      say: (msg) => socket.send(JSON.stringify(msg)),
      raw: (text) => socket.send(text),
      close: () => socket.close(),
      until: (type, ms = 3000) => waitFor(page, type, ms),
    };
    socket.on('message', (data) => page.got.push(JSON.parse(String(data))));
    const pinger = setInterval(() => !page.isSilent && socket.readyState === socket.OPEN && page.say(['ping', 0]), 500);
    socket.on('close', () => {
      page.isClosed = true;
      clearInterval(pinger);
    });
    socket.on('error', () => {});
    socket.on('open', () => resolve(page));
  });
}

/** The latest message of this type, once there is one. */
async function waitFor(page, type, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const found = last(page, type);
    if (found) return found;
    await wait(20);
  }
  throw new Error(`no '${type}' within ${ms} ms`);
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
