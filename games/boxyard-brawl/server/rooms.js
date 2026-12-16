// Who plays with whom: rooms that wait, play a match and wait again. A quick room starts by itself a few seconds after
// its first player came; a friends' room starts when its host says so. Bots take the seats that are left.
// No sockets here: a player is any object { room: null, name, paint, send(message) }, so it can be tested without one.
import { createArena } from '../src/arena.js';
import { createNav } from '../src/nav.js';
import { cleanCode, makeCode, QUICK_WAIT, SEATS, SNAPSHOT_EVERY } from '../src/protocol.js';
import { createBout, leaveBout, peopleOf, playersOf, sendSnapshot, stepBout } from './bout.js';

export const MAX_ROOMS = 20; // a first guess; the load test in step 8D decides

/** random: () => 0..1 (the checks pass a seeded one). */
export function createLobby(random = Math.random, maxRooms = MAX_ROOMS) {
  const arena = createArena();
  return { rooms: new Map(), yard: { arena, nav: createNav(arena) }, random, maxRooms };
}

const refuse = (player, reason) => player.send(['no', reason]);
const isOpen = (room) => !room.bout && room.waiting.length < SEATS;

/** Into the fullest quick room that is waiting, so that players meet, or into a new one. */
export function quickMatch(lobby, player) {
  if (player.room) return;
  const [fullest] = [...lobby.rooms.values()]
    .filter((room) => room.isQuick && isOpen(room))
    .sort((a, b) => b.waiting.length - a.waiting.length);
  enter(fullest ?? openRoom(lobby, true), player);
}

/** Opens a room that only its code leads to. */
export function createPrivate(lobby, player) {
  if (!player.room) enter(openRoom(lobby, false), player);
}

export function joinByCode(lobby, player, text) {
  if (player.room) return;
  const room = lobby.rooms.get(cleanCode(text));
  if (!room || room.isQuick) refuse(player, 'code');
  else enter(room, player);
}

/** The host of a friends' room starts the match. */
export function startByHost(lobby, player) {
  const { room } = player;
  if (room && !room.isQuick && room.waiting[0] === player) startMatch(lobby, room);
}

/** From the result back to waiting. If the others are already playing, a quick player finds another room. */
export function askAgain(lobby, player) {
  const { room } = player;
  if (!room?.watching.has(player)) return;
  if (room.isQuick && !isOpen(room)) {
    leaveRoom(lobby, player);
    quickMatch(lobby, player);
  } else {
    enter(room, player);
  }
}

/** The player goes; in a match a bot takes over the car. */
export function leaveRoom(lobby, player) {
  const { room } = player;
  if (!room) return;
  player.room = null;
  if (room.watching.delete(player)) {
    closeIfEmpty(lobby, room);
  } else if (room.waiting.includes(player)) {
    room.waiting = room.waiting.filter((other) => other !== player);
    if (room.waiting.length === 0) room.waitLeft = QUICK_WAIT;
    tellWaiting(room);
    closeIfEmpty(lobby, room);
  } else if (playersOf(room.bout).length === 1) {
    room.bout = null; // nobody left to see how it ends
    closeIfEmpty(lobby, room);
  } else {
    leaveBout(room.bout, player);
    sendAll(playersOf(room.bout), ['who', peopleOf(room.bout)]);
  }
}

/** One fixed step of every room. */
export function stepRooms(lobby, dt) {
  for (const room of lobby.rooms.values()) {
    if (room.bout) stepMatchOf(room, dt);
    else if (room.isQuick && room.waiting.length > 0) stepWaiting(lobby, room, dt);
  }
}

// ---------- inside a room ----------

/** Null when the server has no room left. */
function openRoom(lobby, isQuick) {
  if (lobby.rooms.size >= lobby.maxRooms) return null;
  let code = makeCode(lobby.random);
  while (lobby.rooms.has(code)) code = makeCode(lobby.random);
  const room = {
    code, isQuick,
    waiting: [], // players for the next match, the host first
    watching: new Set(), // players who still look at the last result
    waitLeft: QUICK_WAIT,
    bout: null, // the match, while there is one
  };
  lobby.rooms.set(code, room);
  return room;
}

function enter(room, player) {
  if (!room) return refuse(player, 'server');
  if (room.bout) return refuse(player, 'playing');
  if (!isOpen(room)) return refuse(player, 'full');
  room.watching.delete(player);
  room.waiting.push(player);
  player.room = room;
  tellWaiting(room);
}

function closeIfEmpty(lobby, { code, waiting, watching, bout }) {
  if (waiting.length === 0 && watching.size === 0 && !bout) lobby.rooms.delete(code);
}

function stepWaiting(lobby, room, dt) {
  room.waitLeft -= dt;
  if (room.waitLeft <= 0 || room.waiting.length === SEATS) startMatch(lobby, room);
}

function startMatch(lobby, room) {
  room.bout = createBout(lobby.yard, room.waiting, lobby.random);
  room.waiting = [];
  room.waitLeft = QUICK_WAIT;
  const people = peopleOf(room.bout);
  playersOf(room.bout).forEach((player, seat) => player.send(['start', seat, people]));
}

function stepMatchOf(room, dt) {
  const { bout } = room;
  stepBout(bout, dt);
  const { phase, winner, scores, wrecks } = bout.match;
  if (phase === 'over' || bout.steps % SNAPSHOT_EVERY === 0) sendSnapshot(bout);
  if (phase !== 'over') return;
  const players = playersOf(bout);
  sendAll(players, ['over', winner.id, scores, wrecks]);
  for (const player of players) room.watching.add(player);
  room.bout = null;
}

function tellWaiting({ code, isQuick, waiting, waitLeft }) {
  const names = waiting.map(({ name }) => name);
  waiting.forEach((player, you) => player.send(['room', isQuick ? null : code, names, you, isQuick ? Math.ceil(waitLeft) : null]));
}

function sendAll(players, message) {
  for (const player of players) player.send(message);
}
