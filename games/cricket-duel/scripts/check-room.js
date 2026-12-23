// Plays matches through the room and the lobby on a made-up clock, with everything that can go wrong: node scripts/check-room.js
import assert from 'node:assert/strict';
import { createLobby, handle, loseLine, tickAll } from '../server/lobby.js';
import { makeComputer } from '../src/computer.js';
import { AWAY_AT_TOSS, AWAY_TIME, bowlFrom, batterOf, bowlerOf, hear } from '../src/room.js';
import { afterBall as scoreBall, inningsOf, isMatchOver, newMatch, nextInnings, isInningsOver } from '../src/match.js';
import { afterBall, newOver } from '../src/over.js';
import { seededRandom } from '../src/random.js';
import { SHOTS } from '../src/shots.js';
import { playComputer } from '../src/solo.js';

const makeWorld = (seed = 1, options = {}) => {
  const random = seededRandom(seed);
  let words = 0;
  return { random, now: 0, lobby: createLobby({ random, makeToken: () => `token${words++}`, ...options }) };
};
function makePage() {
  const got = [];
  return { place: null, got, send: (message) => got.push(JSON.parse(JSON.stringify(message))), last: (type) => got.findLast(([one]) => one === type), count: (type) => got.filter(([one]) => one === type).length };
}
const say = (world, page, ...message) => handle(world.lobby, page, message, world.now);
function pass(world, seconds, each = () => {}) {
  for (let steps = Math.round(seconds * 10); steps > 0; steps--) {
    world.now += 0.1;
    tickAll(world.lobby, world.now);
    each();
  }
}
function pair(world, overs = 2) {
  const [a, b] = [makePage(), makePage()];
  say(world, a, 'create', overs);
  say(world, b, 'join', a.last('waiting')[1].toLowerCase());
  return { a, b, pages: [a, b], room: a.place.room };
}
/** Two computers at the pages; they play as long as the clock runs. */
const players = (world, room, who = [0, 1]) => {
  const all = who.map((me) => makeComputer({ me, level: 'medium', random: world.random, room, act: (message) => message[0] !== 'again' && hear(room, me, message, world.now) }));
  let turn = 0;
  return () => all[turn++ % all.length].think(); // one after the other, so that every phase can be seen
};
const until = (world, what, each, most = 600) => {
  const end = world.now + most;
  while (!what() && world.now < end) pass(world, 0.1, each);
  assert.ok(what(), `never: ${what}`);
};

/** The best shot can be played again out of what the match remembers, also after it has gone over the line. */
function checkBest({ best }) {
  const { bowled, swing, runs, isEdge } = JSON.parse(JSON.stringify(best));
  const again = bowlFrom(bowled);
  again.press({ ...swing, shot: SHOTS[swing.shot] });
  assert.deepEqual([again.decision.runs, again.result.kind === 'edge'], [runs, isEdge], 'the same shot again');
}

// whole matches: each page, which only hears the messages, comes to the same score as the room
for (const [seed, overs] of [[1, 2], [2, 3], [3, 5], [4, 2], [5, 2], [6, 5]]) {
  const world = makeWorld(seed);
  const { a, b, pages, room } = pair(world, overs);
  until(world, () => room.phase === 'done', players(world, room), 3000);
  assert.ok(isMatchOver(room.match));
  assert.deepEqual(a.got.filter(([type]) => ['over', 'ball', 'result'].includes(type)), b.got.filter(([type]) => ['over', 'ball', 'result'].includes(type)), 'both hear the same');
  for (const [i, page] of pages.entries()) {
    const youBat = page.last('begin')[1];
    let match = newMatch({ overs, sides: youBat ? [i, 1 - i] : [1 - i, i] });
    let [over, field, inPlay] = [];
    for (const [type, ...rest] of page.got) {
      if (type === 'over') {
        if (isInningsOver(match)) match = nextInnings(match);
        [over, field] = [newOver(rest[0]), rest[1]];
      }
      if (type === 'ball') {
        const [, seedOfBall, line, length, move, speed, meter] = rest;
        inPlay = bowlFrom({ seed: seedOfBall, over, field, isFreeHit: inningsOf(match).isFreeHit, picks: { style: over.style, line, length, move, speed }, meter });
        over = afterBall(over, inPlay.ball);
      }
      if (type === 'result') {
        const [, swing, decision] = rest;
        if (swing) assert.ok(inPlay.press({ shot: SHOTS[swing[0]], foot: swing[1], second: swing[2] }));
        assert.deepEqual(JSON.parse(JSON.stringify(inPlay.decision)), decision, 'the page works out the same');
        match = scoreBall(match, inPlay);
      }
    }
    assert.deepEqual(match, room.match);
    checkBest(match);
  }
}

// a rematch needs both, and has a new toss
{
  const world = makeWorld(7);
  const { a, b, room } = pair(world);
  until(world, () => room.phase === 'done', players(world, room));
  say(world, a, 'again');
  assert.deepEqual([b.count('wants'), a.count('toss')], [1, 1]);
  say(world, b, 'again');
  assert.deepEqual([room.phase, a.count('toss'), b.count('toss')], ['toss', 2, 2]);
}

// nobody does anything: the room goes on by itself, and after three turns they are out
{
  const world = makeWorld(8);
  const { a, b, room } = pair(world);
  until(world, () => a.count('idle') + b.count('idle') > 0, undefined, 200);
  assert.equal(room.phase, 'done');
  assert.equal(a.count('left') + b.count('left'), 1);
}
// but a batter who is awake and only leaves balls alone stays in
{
  const world = makeWorld(9);
  const { room, pages } = pair(world);
  const both = players(world, room);
  let left = 0;
  until(world, () => left === 5, () => {
    if (room.phase === 'ball') {
      left++;
      say(world, pages[batterOf(room)], 'swing', room.no, null, true);
    } else both();
  });
  assert.ok(pages.every((page) => !page.count('idle')));
}

// the line breaks and comes back on a new one, in every phase
for (const phase of ['toss', 'over', 'aim', 'ball']) for (const who of ['bowler', 'batter']) {
  const world = makeWorld(11);
  const { pages, room } = pair(world);
  const both = players(world, room);
  until(world, () => room.phase === phase && (phase !== 'ball' || room.no >= 4), both);
  const index = phase === 'toss' ? Number(who === 'batter') : who === 'batter' ? batterOf(room) : bowlerOf(room);
  const token = pages[index].got.findLast(([type]) => type === 'seat')[1];
  loseLine(world.lobby, pages[index], world.now);
  assert.equal(pages[1 - index].last('away')[1], phase === 'toss' ? AWAY_AT_TOSS : AWAY_TIME);
  pass(world, AWAY_TIME - 5);
  assert.equal(room.phase, phase, 'the match waits');
  const back = makePage();
  say(world, back, 'back', token);
  assert.equal(pages[1 - index].count('here'), 1);
  if (phase === 'ball' && who === 'bowler') say(world, pages[1 - index], 'swing', room.no, null, true);
  const { you, phase: now } = back.last('state')[1];
  assert.deepEqual([you, now], [index, room.phase]);
  if (phase === 'ball' && who === 'batter') assert.equal(room.phase, 'aim', 'the ball is bowled again');
  loseLine(world.lobby, pages[index], world.now); // the server notices late that the old line is dead
  assert.deepEqual(room.away, [null, null], 'that does not count any more');
  until(world, () => room.phase === 'done', both);
  assert.ok(isMatchOver(room.match), 'and they play to the end');
}
// a batter who goes away at every ball to see it twice gets that only two times
{
  const world = makeWorld(12);
  const { pages, room } = pair(world);
  const both = players(world, room);
  const batter = () => pages[batterOf(room)];
  const balls = [];
  for (let i = 0; i < 3; i++) {
    until(world, () => room.phase === 'ball', both);
    const before = pages[0].count('result');
    const page = batter();
    say(world, page, 'hidden');
    say(world, page, 'shown');
    balls.push(pages[0].count('result') - before);
  }
  assert.deepEqual(balls, [0, 0, 1]);
}
// gone for too long: the other one wins, and there is no way back
{
  const world = makeWorld(13);
  const { a, b, room } = pair(world);
  until(world, () => room.phase === 'aim', players(world, room));
  const [, token] = a.last('seat');
  loseLine(world.lobby, a, world.now);
  pass(world, AWAY_TIME + 1);
  assert.deepEqual([b.last('left'), room.phase], [['left', true], 'done']);
  const late = makePage();
  say(world, late, 'back', token);
  assert.equal(late.count('gone'), 1);
  say(world, b, 'leave');
  pass(world, 0.2);
  assert.deepEqual([world.lobby.rooms.size, world.lobby.seats.size], [0, 0], 'nothing is left behind');
}
// the one who opened the room looks at another app to send the link, and his friend is faster
{
  const world = makeWorld(14);
  const [host, guest] = [makePage(), makePage()];
  say(world, host, 'create', 3);
  const [, token] = host.last('seat');
  loseLine(world.lobby, host, world.now);
  pass(world, 60);
  say(world, guest, 'join', host.last('waiting')[1]);
  assert.equal(guest.count('away'), 1);
  const back = makePage();
  say(world, back, 'back', token);
  assert.equal(back.last('state')[1].phase, 'toss');
}
// quick match, a full server, wrong codes
{
  const world = makeWorld(15, { maxRooms: 1 });
  const [a, b, c, d] = [makePage(), makePage(), makePage(), makePage()];
  say(world, a, 'join', 'ZZZZ');
  assert.equal(a.count('nocode'), 1);
  say(world, a, 'quick');
  say(world, b, 'quick');
  assert.deepEqual([a.last('toss')[1], b.last('seat')[2]], [2, false], 'two overs, no friend');
  say(world, c, 'create', 2);
  say(world, d, 'quick');
  assert.deepEqual([c.count('full'), d.count('full')], [1, 1]);
  const other = makeWorld(16);
  say(other, c, 'quick');
  loseLine(other.lobby, c, 0);
  say(other, d, 'quick');
  assert.equal(d.last('waiting')[1], null, 'nobody is matched with one who has gone');
}
// nonsense and tricks: nothing of it moves the match or stops the server
{
  const world = makeWorld(17);
  const { pages, room } = pair(world);
  const both = players(world, room);
  const nonsense = [['toss', 'x'], ['over', ['fast'], 'balanced'], ['over', 'constructor', 'balanced'], ['over', 'fast', '__proto__'], ['ball', 'off', 'good', 'googly2', 'normal', 0.5], ['ball', 'off', 'good', 'straight', 'normal', 'x'], ['ball', 'off', 'good', 'straight', 'normal', 7],
    ['ball'], ['over'], ['swing'], ['swing', 1, ['length', 'front', 1]], ['swing', 99, [0, 'front', 1]], ['create', 2], ['quick'], ['join', 'AAAA'], ['back', 'token0'], ['nothing'], [null], ['again'], ['create', { a: 1 }]];
  for (const phase of ['toss', 'over', 'aim']) {
    until(world, () => room.phase === phase, both);
    for (const page of pages) for (const message of nonsense) say(world, page, ...message);
    assert.equal(room.phase, phase);
  }
  until(world, () => room.phase === 'ball', both);
  const { no } = room;
  say(world, pages[bowlerOf(room)], 'swing', no, [1, 'front', 0.6], true);
  assert.equal(room.no, no, 'the bowler cannot bat');
  assert.equal(room.phase, 'ball');
  say(world, pages[batterOf(room)], 'swing', no, [1, 'front', 99], true);
  assert.equal(pages[0].last('result')[2], null, 'a press long after the ball counts for nothing');
}

// the computer in the page: a whole match without any time limit
{
  const got = [];
  const random = seededRandom(5);
  const link = playComputer({ overs: 2, level: 'hard', onMessage: (message) => got.push(message), random });
  const find = (type) => got.findLast(([one]) => one === type);
  for (let i = 0; i < 100; i++) link.update(1); // he thinks for a long time
  if (!find('begin')) link.send(['toss', 'bowl']);
  let answered = 0;
  let style = 'fast';
  for (let i = 0; i < 6000 && got.filter(([type]) => type === 'result').length < 60; i++) {
    link.update(0.1);
    const ball = find('ball');
    link.send(['over', style = style === 'fast' ? 'medium' : 'fast', 'attacking']);
    link.send(['ball', 'off', 'good', 'straight', 'normal', 0.5]);
    if (ball && ball[1] !== answered) link.send(['swing', answered = ball[1], [1, 'front', 0.6], true]);
  }
  assert.ok(got.filter(([type]) => type === 'result').length >= 6);
  assert.equal(got.filter(([type]) => type === 'idle' || type === 'left').length, 0);
}

// against the computer: whoever only watches is not thrown out
{
  const got = [];
  const link = playComputer({ overs: 5, level: 'easy', onMessage: (message) => got.push(message), random: seededRandom(5) });
  const count = (wanted) => got.filter(([type]) => type === wanted).length;
  link.update(1);
  if (!count('begin')) link.send(['toss', 'bat']);
  let answered = 0;
  for (let i = 0; i < 3000 && count('result') < 5; i++) {
    link.update(0.1);
    const ball = got.findLast(([type]) => type === 'ball');
    if (ball && ball[1] !== answered) link.send(['swing', answered = ball[1], null, false]);
  }
  assert.ok(count('result') >= 5, 'five balls let go by, and the match goes on');
  assert.equal(count('idle') + count('left'), 0);
}
console.log('room ok');
