// The 2 Player rooms: matching two players (a random quick match or a friend's room code), then running their duel
// ball by ball on the server's clock. No sockets here: a player is any object with send(message), so the rules can be
// tested without a network (npm run check-room). `now` is in seconds.
import { createDuel, resolveBall, recordBall, leave, isChoice, isSwingCode, batterOf, bowlerOf, overOf, TRICK_NAMES, LENGTH_NAMES } from '../src/duel.js';
import { makeCode, cleanCode, PICK_TIME, PICK_SLACK, BALL_GAP, WICKET_GAP, BREAK_GAP, SWING_TIMEOUT } from '../src/protocol.js';

// 2 players a room and a few small messages a ball: even this many rooms costs the small VPS next to nothing
export const MAX_ROOMS = 500;
const START_GAP = 3; // from 'start' to the first ball: the toss card ("You bat first")

/** random: a () => [0, 1) function (tests pass a seeded one). */
export function createLobby(random = Math.random, maxRooms = MAX_ROOMS) {
  return { rooms: new Map(), quickRoom: null, random, maxRooms };
}

/** A player asks for a random opponent: joins the one waiting, or waits for the next one. */
export function quickMatch(lobby, player, now) {
  if (player.room) return;
  const waiting = lobby.quickRoom;
  if (waiting) {
    lobby.quickRoom = null;
    return seat(waiting, player, now);
  }
  const room = openRoom(lobby, player, true);
  if (room) lobby.quickRoom = room;
}

/** A player opens a private room; its code goes back to them for a friend link. */
export function createPrivate(lobby, player) {
  if (!player.room) openRoom(lobby, player, false);
}

/** A player joins a friend's private room by its code. */
export function joinByCode(lobby, player, text, now) {
  if (player.room) return;
  const room = lobby.rooms.get(cleanCode(text));
  if (!room || room.isQuick || room.state !== 'waiting') return player.send(['nocode']);
  seat(room, player, now);
}

/** The bowler's pick for the next ball. It is bowled once the batter's page has finished showing the last ball. */
export function bowl(player, trick, length, now) {
  const room = player.room;
  const choice = { trick, length };
  if (!room || room.state !== 'playing' || room.ball || room.pick || !isChoice(choice)) return;
  if (room.players.indexOf(player) !== bowlerOf(room.duel)) return;
  room.pick = choice;
  sendBallWhenDue(room, now);
}

/** The batter's swing for the ball in play: the server replays the ball with it and tells both what it did. */
export function swing(player, ballNo, code, now) {
  const room = player.room;
  if (!room || !room.ball || room.ball.no !== ballNo || !isSwingCode(code)) return;
  if (room.players.indexOf(player) !== batterOf(room.duel)) return;
  settleBall(room, code, now);
}

/** A rematch: a new duel (a new toss) once both players have asked. */
export function askAgain(player, now) {
  const room = player.room;
  if (!room || room.state !== 'over' || room.players.includes(null)) return;
  room.wantsAgain[room.players.indexOf(player)] = true;
  if (room.wantsAgain.every(Boolean)) startDuel(room, now);
}

/** A player leaves (closed the page, dropped, or stopped waiting). Mid-duel, the one who stays wins (design Q3). */
export function leaveRoom(lobby, player) {
  const room = player.room;
  if (!room) return;
  player.room = null;
  const index = room.players.indexOf(player);
  room.players[index] = null;
  if (room.state === 'playing') leave(room.duel, index);
  if (room.state !== 'waiting') room.state = 'over';
  for (const other of room.players) other?.send(['left']);
  if (room.players.every((p) => p === null) || room.state === 'waiting') closeRoom(lobby, room);
}

/** The server's clock: bowls a pick that is due, picks for a bowler who ran out of time, and gives up on a swing that
 *  never came (a hidden tab, a dead network). */
export function tick(lobby, now) {
  for (const room of lobby.rooms.values()) {
    if (room.state !== 'playing') continue;
    if (room.ball && now >= room.ball.sentAt + SWING_TIMEOUT) settleBall(room, null, now);
    if (!room.ball && !room.pick && now >= room.pickDeadline) room.pick = randomChoice(lobby.random);
    sendBallWhenDue(room, now);
  }
}

// ---------- inside a room ----------

function openRoom(lobby, player, isQuick) {
  if (lobby.rooms.size >= lobby.maxRooms) return player.send(['full']);
  let code = makeCode(lobby.random);
  while (lobby.rooms.has(code)) code = makeCode(lobby.random);
  const room = { code, isQuick, state: 'waiting', players: [player, null], random: lobby.random, duel: null, ballNo: 0, ball: null, pick: null, nextBallAt: 0, pickDeadline: 0, wantsAgain: [false, false] };
  lobby.rooms.set(code, room);
  player.room = room;
  player.send(['waiting', isQuick ? null : code]);
  return room;
}

function closeRoom(lobby, room) {
  lobby.rooms.delete(room.code);
  if (lobby.quickRoom === room) lobby.quickRoom = null;
}

function seat(room, player, now) {
  room.players[room.players.indexOf(null)] = player;
  player.room = room;
  startDuel(room, now);
}

function startDuel(room, now) {
  const firstBatter = room.random() < 0.5 ? 0 : 1;
  Object.assign(room, { state: 'playing', duel: createDuel(firstBatter), ballNo: 0, ball: null, pick: null, wantsAgain: [false, false] });
  waitForNextBall(room, now + START_GAP);
  room.players.forEach((p, you) => p.send(['start', you, firstBatter]));
}

function waitForNextBall(room, at) {
  room.nextBallAt = at;
  room.pickDeadline = at + PICK_TIME + PICK_SLACK;
}

function sendBallWhenDue(room, now) {
  if (room.state !== 'playing' || room.ball || !room.pick || now < room.nextBallAt) return;
  const { trick, length } = room.pick;
  room.ballNo += 1;
  room.ball = { no: room.ballNo, seed: Math.floor(room.random() * 2 ** 31), choice: room.pick, over: overOf(room.duel), sentAt: now };
  room.pick = null;
  sendBoth(room, ['ball', room.ball.no, room.ball.seed, trick, length]);
}

function settleBall(room, code, now) {
  const { no, seed, choice, over } = room.ball;
  const result = resolveBall(seed, choice, over, code);
  const inningsBefore = room.duel.innings.length;
  recordBall(room.duel, result);
  room.ball = null;
  sendBoth(room, ['result', no, code, result.kind, result.runs, result.isOut]);
  if (room.duel.status === 'over') {
    room.state = 'over';
    return;
  }
  const isBreak = room.duel.innings.length !== inningsBefore;
  waitForNextBall(room, now + BALL_GAP + (result.isOut ? WICKET_GAP : 0) + (isBreak ? BREAK_GAP : 0));
}

function sendBoth(room, msg) {
  for (const p of room.players) p?.send(msg);
}

function randomChoice(random) {
  return { trick: TRICK_NAMES[Math.floor(random() * TRICK_NAMES.length)], length: LENGTH_NAMES[Math.floor(random() * LENGTH_NAMES.length)] };
}
