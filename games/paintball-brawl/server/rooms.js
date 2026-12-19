// Who plays with whom: rooms that wait, play a match and wait again. A quick room starts by itself a few seconds after
// its first player came; a friends' room starts when its host says so. Bots take the seats that are left.
// A player whose line broke keeps the seat for a while; whoever leaves a result open for long loses it.
// No sockets here: a player is any object { room: null, name, key, send(message) }, so it can be tested without
// one.
import { createArena } from '../src/arena.js';
import { createNavMap } from '../src/nav-map.js';
import { AT, AWAY_LIMIT, cleanCode, makeCode, QUICK_WAIT, SEATS, SNAPSHOT_EVERY } from '../src/protocol.js';
import { createBout, joinBout, leaveBout, peopleOf, playersOf, sendSnapshot, sendSnapshotTo, sendStart, stepBout } from './bout.js';

export const MAX_ROOMS = 8; // the most that keeps full speed on the live computer, which is small and shared: npm run check-load
const RESULT_LIMIT = 120; // seconds a player may look at a result: an open page must not keep a room for ever
const LATEST_JOIN = 60; // seconds a match must still have for a newcomer
const HOST_LIMIT = 15; // seconds friends who are ready wait for a host who is not

/** random: () => 0..1 (the checks pass a seeded one). */
export function createLobby(random = Math.random, maxRooms = MAX_ROOMS) {
  const arena = createArena();
  return { rooms: new Map(), yard: { arena, navMap: createNavMap(arena) }, random, maxRooms };
}

const refuse = (player, reason) => player.send(['no', reason]);
/** Everybody in the room, the ones ready for the next match first. */
const everyoneIn = ({ waiting, watching, bout }) => [...waiting, ...(bout ? playersOf(bout) : []), ...watching];
const isWaitingOpen = (room) => !room.bout && room.waiting.length < SEATS;

/** Into the fullest quick room that is waiting, so that players meet; else into a match that is on, in the place of a
 * bot; else into a new room. */
export function quickMatch(lobby, player) {
  if (player.room) return;
  const quick = [...lobby.rooms.values()].filter(({ isQuick }) => isQuick);
  const [fullest] = quick.filter((room) => isWaitingOpen(room) && room.waiting.length > 0).sort((a, b) => b.waiting.length - a.waiting.length);
  if (!fullest && quick.some((room) => joinMatch(room, player))) return;
  enter(fullest ?? openRoom(lobby, true, player), player);
}

function joinMatch(room, player) {
  const { bout } = room;
  if (!bout || bout.round.timeLeft < LATEST_JOIN || !joinBout(bout, player)) return false;
  player.room = room;
  sendAll(playersOf(bout).filter((other) => other !== player), ['who', peopleOf(bout)]);
  sendStart(bout, player);
  return true;
}

/** Opens a room that only its code leads to. */
export function createPrivate(lobby, player) {
  if (!player.room) enter(openRoom(lobby, false, player), player);
}

/** Into a friends' room. If it is playing, the newcomer waits there and has a seat in the next match. */
export function joinByCode(lobby, player, text) {
  if (player.room) return;
  const room = lobby.rooms.get(cleanCode(text));
  if (!room || room.isQuick) refuse(player, 'code');
  else if (everyoneIn(room).length >= SEATS) refuse(player, 'full'); // who looks at the result keeps a seat
  else enter(room, player);
}

/** The host of a friends' room starts the match; bots take the seats nobody has. */
export function startByHost(lobby, player) {
  const { room } = player;
  if (room && !room.isQuick && !room.bout && room.host === player && room.waiting.includes(player)) startMatch(lobby, room);
}

/** From the result back to waiting. If the others are already playing, a quick player finds another room,
 * and a friend waits for their next match. */
export function askAgain(lobby, player) {
  const { room } = player;
  if (!room) refuse(player, 'gone'); // looked at the result for too long
  if (!room?.watching.has(player)) return;
  if (room.isQuick && !isWaitingOpen(room)) {
    leaveRoom(lobby, player);
    quickMatch(lobby, player);
  } else {
    enter(room, player);
  }
}

/** The player's line broke, but they may well be back in a moment. */
export function loseLine(player) {
  if (!player.room) return;
  Object.assign(player, { isAway: true, awayFor: 0 });
  tellWaiting(player.room);
}

/** Who has this key and still has a place? */
export const findPlayer = (lobby, key) =>
  [...lobby.rooms.values()].flatMap(everyoneIn).find((player) => typeof key === 'string' && player.key === key);

/** A player found by findPlayer is on a new line: tells them where they are. */
export function comeBack(player) {
  const { room } = player;
  player.isAway = false;
  player.send(['back']);
  if (room.watching.has(player)) {
    sendSnapshotTo(room.lastBout, player); // it may have ended without them
    player.send(overMessage(room.lastBout));
  } else if (!room.waiting.includes(player)) {
    sendStart(room.bout, player);
  }
  tellWaiting(room);
}

/** The player goes; in a match a bot takes over. */
export function leaveRoom(lobby, player) {
  const { room } = player;
  if (!room) return;
  player.room = null;
  if (room.waiting.includes(player)) {
    room.waiting = room.waiting.filter((other) => other !== player);
    if (room.waiting.length === 0) room.waitLeft = QUICK_WAIT;
  } else if (!room.watching.delete(player)) {
    leaveMatch(room, player);
  }
  if (room.host === player) [room.host] = everyoneIn(room);
  tellWaiting(room);
  closeIfEmpty(lobby, room);
}

function leaveMatch(room, player) {
  if (playersOf(room.bout).length === 1) {
    room.bout = null; // nobody left to see how it ends
    return;
  }
  leaveBout(room.bout, player);
  sendAll(playersOf(room.bout), ['who', peopleOf(room.bout)]);
}

/** One fixed step of every room. */
export function stepRooms(lobby, dt) {
  for (const room of lobby.rooms.values()) {
    dropAbsent(lobby, room, dt);
    replaceSlowHost(room, dt);
    if (room.bout) stepMatchOf(room, dt);
    else if (room.isQuick && room.waiting.length > 0) stepWaiting(lobby, room, dt);
  }
}

// ---------- inside a room ----------

/** Null when the server has no room left. */
function openRoom(lobby, isQuick, host) {
  if (lobby.rooms.size >= lobby.maxRooms) return null;
  let code = makeCode(lobby.random);
  while (lobby.rooms.has(code)) code = makeCode(lobby.random);
  const room = {
    code, isQuick, host,
    waiting: [], // players for the next match
    watching: new Set(), // players who still look at the last result
    waitLeft: QUICK_WAIT,
    bout: null, // the match, while there is one
    lastBout: null, // the one the result is about
    hostLateFor: 0, // seconds
  };
  lobby.rooms.set(code, room);
  return room;
}

function enter(room, player) {
  if (!room) return refuse(player, 'server');
  room.watching.delete(player);
  room.waiting.push(player);
  player.room = room;
  tellWaiting(room);
}

function closeIfEmpty(lobby, { code, waiting, watching, bout }) {
  if (waiting.length === 0 && watching.size === 0 && !bout) lobby.rooms.delete(code);
}

function dropAbsent(lobby, room, dt) {
  for (const player of everyoneIn(room)) {
    if (player.isAway) player.awayFor += dt;
    if (room.watching.has(player)) player.watchedFor += dt;
    const isGone = (player.isAway && player.awayFor >= AWAY_LIMIT) || (room.watching.has(player) && player.watchedFor >= RESULT_LIMIT);
    if (isGone) leaveRoom(lobby, player);
  }
}

/** Friends must not be stuck because the host is still at the result, or has lost the line. */
function replaceSlowHost(room, dt) {
  const isReady = (player) => room.waiting.includes(player) && !player.isAway;
  const next = room.waiting.find(isReady);
  if (room.isQuick || room.bout || !next || isReady(room.host)) {
    room.hostLateFor = 0;
    return;
  }
  room.hostLateFor += dt;
  if (room.hostLateFor < HOST_LIMIT) return;
  room.host = next;
  tellWaiting(room);
}

function stepWaiting(lobby, room, dt) {
  room.waitLeft -= dt;
  if (room.waitLeft <= 0 || room.waiting.length === SEATS) startMatch(lobby, room);
}

function startMatch(lobby, room) {
  room.bout = createBout(lobby.yard, room.waiting, lobby.random);
  room.waiting = [];
  room.waitLeft = QUICK_WAIT;
  for (const player of playersOf(room.bout)) sendStart(room.bout, player);
}

function stepMatchOf(room, dt) {
  const { bout } = room;
  stepBout(bout, dt);
  const { result } = bout.round;
  if (result || bout.steps % SNAPSHOT_EVERY === 0) sendSnapshot(bout);
  if (!result) return;
  const players = playersOf(bout);
  sendAll(players, overMessage(bout));
  for (const player of players) {
    player.watchedFor = 0;
    room.watching.add(player);
  }
  Object.assign(room, { bout: null, lastBout: bout });
  tellWaiting(room);
}

const overMessage = ({ round: { result } }) => ['over', result];

/** In a quick room only those who wait are shown: the others may well not come back. */
function tellWaiting(room) {
  const { code, isQuick, waiting, watching, host, bout, waitLeft } = room;
  const shown = isQuick ? waiting : everyoneIn(room);
  const stateOf = (player) => {
    if (player.isAway) return AT.away;
    if (waiting.includes(player)) return AT.ready;
    return watching.has(player) ? AT.result : AT.playing;
  };
  const people = shown.map((player) => [player.name, stateOf(player)]);
  const ends = isQuick
    ? [null, null, Math.ceil(waitLeft), null]
    : [code, shown.indexOf(host), null, bout && Math.ceil(bout.round.timeLeft)];
  waiting.forEach((player, you) => player.send(['room', people, you, ...ends]));
}

function sendAll(players, message) {
  for (const player of players) player.send(message);
}
