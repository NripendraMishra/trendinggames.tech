// One match between two players, 0 and 1: whose turn it is, how long he has, what a ball does, who has gone. It is the only one that decides;
// the server runs it for two people, the page itself for a match against the computer. No sockets and no drawing here: a player is anything with
// send(message). `now` is in seconds. The messages are listed in protocol.js.
import { LAST_PRESS, makeBallInPlay } from './ball-in-play.js';
import { LENGTHS, LINES, SPEEDS, STYLES, makeDelivery } from './bowling.js';
import { FIELDS, fieldersFor } from './fields.js';
import { afterBall as scoreBall, battingSide, inningsOf, isInningsOver, isMatchOver, newMatch, nextInnings } from './match.js';
import { NOT_STOPPED } from './meter.js';
import { afterBall, canBowl, isOver, newOver, readingOf } from './over.js';
import { OVER_TOLD, RUN_UP, restsAt } from './pace.js';
import { seededRandom } from './random.js';
import { meet, releaseOf } from './reach.js';
import { FEET, SHOTS } from './shots.js';

export const TIMES = { toss: 8, over: 15, aim: 10 }; // seconds a player has to choose
const SLACK = 2; // more, for the way the message has to go
const SWING_SLACK = 4; // for a batter's page that is slow
export const AWAY_TIME = 30; // seconds a player may be gone
export const AWAY_AT_TOSS = 120; // before the first ball: whoever opened the room may still be where he sent the link
const TOSS_TOLD = 3;
const BREAK_TOLD = 6; // between the innings
const GAP = 0.3; // between two balls
const LATER = 0.5; // the bowler sees every ball this much later than the batter (play.js)
const IDLE_AT_MOST = 3; // turns in a row without doing anything
const VOID_AT_MOST = 2; // balls a batter may get again because he was gone; more, and he could look at every ball twice

/** hasClock: whether the players have only so much time. Call startMatch next. */
export function createRoom({ overs, players, random, hasClock = true }) {
  return {
    overs, players: [...players], random, hasClock,
    phase: 'done', // 'toss', then 'over' (the bowler picks his style and field), 'aim' (he picks a ball), 'ball' (the batter plays it); 'done'
    chooser: 0, match: null, over: null, field: null, lastStyle: null,
    no: 0, pick: null, ball: null, // ball: { inPlay, overBefore, sentAt }
    lastBall: null, // the inPlay of the ball before
    nextAt: 0, deadline: Infinity,
    away: [null, null], isLate: [false, false], idle: [0, 0], voids: [0, 0], wants: [false, false],
  };
}

export const batterOf = ({ match }) => battingSide(match);
export const bowlerOf = ({ match }) => 1 - battingSide(match);
const awayTime = ({ phase }) => (phase === 'toss' ? AWAY_AT_TOSS : AWAY_TIME);
const isPaused = ({ away }) => away.some((since) => since !== null);
const sendBoth = ({ players }, message) => players.forEach((player) => player?.send(message));

/** A new match, from the toss on. */
export function startMatch(room, now) {
  Object.assign(room, { phase: 'toss', chooser: room.random() < 0.5 ? 0 : 1, match: null, over: null, field: null, pick: null, ball: null, lastBall: null, isLate: [false, false], idle: [0, 0], voids: [0, 0], wants: [false, false] });
  room.players.forEach((player, i) => player?.send(['toss', room.overs, room.chooser === i]));
  giveTime(room, now);
}

/** From `nextAt` on it can go on; the one whose turn it is has his time from then. */
function giveTime(room, nextAt) {
  room.nextAt = nextAt;
  room.deadline = !room.hasClock ? Infinity : room.phase === 'ball' ? room.ball.sentAt + RUN_UP + room.ball.inPlay.perfectAt + LAST_PRESS + SWING_SLACK : nextAt + LATER + TIMES[room.phase] + SLACK;
}

/** A message of a player that belongs to the match. Whatever is not his turn or makes no sense is not heard. */
export function hear(room, index, [type, ...rest], now) {
  if (type === 'again') askAgain(room, index, now);
  if (type === 'toss' && room.phase === 'toss' && index === room.chooser && (rest[0] === 'bat' || rest[0] === 'bowl')) {
    room.idle[index] = 0;
    decideToss(room, rest[0], now);
  }
  if (type === 'over' && room.phase === 'over' && index === bowlerOf(room) && isOverPick(room, rest)) {
    room.idle[index] = 0;
    beginOver(room, rest, now);
  }
  if (type === 'ball' && room.phase === 'aim' && index === bowlerOf(room) && !room.pick && isBallPick(room, rest)) {
    room.idle[index] = 0;
    room.pick = rest.slice(0, 5);
    bowlWhenDue(room, now);
  }
  if (type === 'swing' && room.phase === 'ball' && index === batterOf(room) && rest[0] === room.no) {
    const [, swing, isAwake] = rest;
    if (isSwing(swing)) {
      room.idle[index] = 0;
      settle(room, swing, now);
    } else {
      settle(room, null, now);
      countIdle(room, index, Boolean(isAwake), now);
    }
  }
}

const isKey = (kinds, key) => typeof key === 'string' && Object.hasOwn(kinds, key);
const isOverPick = ({ lastStyle }, [style, field]) => isKey(STYLES, style) && style !== lastStyle && isKey(FIELDS, field);
const isBallPick = ({ over }, [line, length, move, speed, meter]) => isKey(LINES, line) && isKey(LENGTHS, length) && canBowl(over, { length })
  && STYLES[over.style].moves.includes(move) && isKey(SPEEDS, speed) && typeof meter === 'number' && meter >= 0 && meter <= 1;
const isSwing = (swing) => Array.isArray(swing) && Number.isInteger(swing[0]) && swing[0] in SHOTS && FEET.includes(swing[1]) && Number.isFinite(swing[2]);

function decideToss(room, what, now) {
  const first = what === 'bat' ? room.chooser : 1 - room.chooser;
  room.match = newMatch({ overs: room.overs, sides: [first, 1 - first] });
  room.players.forEach((player, i) => player?.send(['begin', first === i, room.chooser === i]));
  waitForOver(room, now + (room.hasClock ? TOSS_TOLD : 0));
}

function waitForOver(room, at) {
  Object.assign(room, { phase: 'over', lastStyle: room.over?.style ?? null, pick: null });
  giveTime(room, at);
}

function beginOver(room, [style, field], now) {
  Object.assign(room, { over: newOver(style), field, phase: 'aim' });
  sendBoth(room, ['over', style, field]);
  giveTime(room, now + (room.hasClock ? OVER_TOLD : 0));
}

/** The ball goes out once both have seen the last one. The seed makes everybody's copy of it the same. */
function bowlWhenDue(room, now) {
  if (room.phase !== 'aim' || !room.pick || now < room.nextAt || isPaused(room)) return;
  const [line, length, move, speed, meter] = room.pick;
  const seed = Math.floor(room.random() * 2 ** 31);
  const { over, field, match } = room;
  const inPlay = bowlFrom({ seed, over, field, isFreeHit: inningsOf(match).isFreeHit, picks: { style: over.style, line, length, move, speed }, meter });
  Object.assign(room, { phase: 'ball', pick: null, no: room.no + 1, over: afterBall(over, inPlay.ball), ball: { inPlay, overBefore: over, sentAt: now } });
  sendBoth(room, ['ball', room.no, seed, line, length, move, speed, meter]);
  giveTime(room, now);
}

/** The ball that comes of a seed and the picks: the same on every page and on the server. It keeps what it was made from, so that it can be shown again. */
export function bowlFrom(bowled) {
  const { seed, over, field, isFreeHit, picks, meter } = bowled;
  const random = seededRandom(seed);
  const ball = makeDelivery({ picks, meter, reading: readingOf(over, picks), random });
  return Object.assign(makeBallInPlay({ ball, release: releaseOf(ball), fielders: fieldersFor(field, STYLES[ball.style]), isFreeHit, random, meet }), { bowled });
}

/** What the ball did. swing: [number of the shot, foot, second], or null. */
function settle(room, swing, now) {
  const { inPlay, sentAt } = room.ball;
  const isPlayed = swing !== null && inPlay.press({ shot: SHOTS[swing[0]], foot: swing[1], second: swing[2] }) !== null;
  room.match = scoreBall(room.match, inPlay);
  room.lastBall = inPlay;
  room.ball = null;
  const ends = Math.max(now, sentAt + RUN_UP + restsAt(inPlay)) + (room.hasClock ? GAP : 0);
  if (isMatchOver(room.match)) room.phase = 'done';
  else if (isInningsOver(room.match)) {
    room.match = nextInnings(room.match);
    room.over = null;
    waitForOver(room, ends + (room.hasClock ? BREAK_TOLD : 0));
  } else if (isOver(room.over)) waitForOver(room, ends);
  else {
    room.phase = 'aim';
    giveTime(room, ends);
  }
  room.players.forEach((player, i) => {
    if (room.isLate[i]) player?.send(stateFor(room, i)); // he came back in the middle of this ball and has not seen it
    else player?.send(['result', room.no, isPlayed ? swing : null, inPlay.decision]);
  });
  room.isLate = [false, false];
}

/** After every turn that somebody let go by; three in a row and he is out of the match, unless he keeps nobody waiting (the computer). */
function countIdle(room, index, isAwake, now) {
  if (!room.hasClock) return;
  room.idle[index] = isAwake ? 0 : room.idle[index] + 1;
  if (room.idle[index] < IDLE_AT_MOST) return;
  room.players[index]?.send(['idle']);
  leave(room, index, now);
}

/** The clock: somebody is gone too long, a ball is due, or somebody has let his time run out. */
export function tick(room, now) {
  room.away.forEach((since, i) => {
    if (since !== null && now - since > awayTime(room)) leave(room, i);
  });
  if (isPaused(room) || room.phase === 'done') return;
  bowlWhenDue(room, now);
  if (now < room.deadline) return;
  const one = (kinds) => kinds[Math.floor(room.random() * kinds.length)];
  if (room.phase === 'toss') decideToss(room, one(['bat', 'bowl']), now);
  else if (room.phase === 'over') {
    const bowler = bowlerOf(room);
    beginOver(room, [one(Object.keys(STYLES).filter((style) => style !== room.lastStyle)), 'balanced'], now);
    countIdle(room, bowler, false, now);
  } else if (room.phase === 'aim' && !room.pick) {
    const bowler = bowlerOf(room);
    room.pick = [one(Object.keys(LINES)), one(['full', 'good']), one(STYLES[room.over.style].moves), 'normal', NOT_STOPPED];
    bowlWhenDue(room, now);
    countIdle(room, bowler, false, now);
  } else if (room.phase === 'ball') {
    const batter = batterOf(room);
    settle(room, null, now);
    countIdle(room, batter, false, now);
  }
}

/** Another match with a new toss, once both want it. */
function askAgain(room, index, now) {
  if (room.phase !== 'done' || room.players.includes(null)) return;
  room.wants[index] = true;
  if (room.wants.every(Boolean)) startMatch(room, now);
  else room.players[1 - index].send(['wants']);
}

/** A player's line is gone, or he looks at something else. The match waits for him. */
export function goAway(room, index, now) {
  if (room.away[index] !== null || room.players[index] === null) return;
  room.away[index] = now;
  room.players[1 - index]?.send(['away', awayTime(room)]);
}

/** He is back, perhaps on a new line. A ball that he should have played is bowled again. */
export function comeBack(room, index, player, now) {
  room.players[index] = player;
  room.away[index] = null;
  room.players[1 - index]?.send(['here']);
  if (room.phase === 'ball' && index === bowlerOf(room)) {
    room.isLate[index] = true;
    if (isPaused(room)) return;
    giveTime(room, now);
    room.deadline = Math.max(room.deadline, now + SWING_SLACK);
    return;
  }
  if (room.phase === 'ball' && room.voids[index] < VOID_AT_MOST) {
    room.voids[index]++;
    Object.assign(room, { phase: 'aim', over: room.ball.overBefore, ball: null, pick: null, isLate: [false, false] });
    room.players[1 - index]?.send(stateFor(room, 1 - index));
  } else if (room.phase === 'ball') settle(room, null, now);
  player.send(stateFor(room, index));
  if (room.phase !== 'done') giveTime(room, Math.max(room.nextAt, now + 1));
}

/** Everything a page needs to go on from here. */
function stateFor(room, index) {
  const { overs, phase, chooser, match, over, field } = room;
  return ['state', { you: index, overs, phase, isChooser: chooser === index, match, over, field }];
}

/** A player is gone for good. In the middle of a match the other one wins. */
export function leave(room, index) {
  if (room.players[index] === null) return;
  room.players[index] = null;
  room.away[index] = null;
  room.players[1 - index]?.send(['left', room.phase !== 'done']);
  room.phase = 'done';
}
