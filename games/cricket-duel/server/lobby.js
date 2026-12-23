// Who plays whom: a friend's room by its code, or the next one who comes. The match itself is in src/room.js. No sockets here: a player is any
// object with send(message). `now` is in seconds.
import { OVERS, QUICK_OVERS, cleanCode, makeCode } from '../src/protocol.js';
import { comeBack, createRoom, goAway, hear, leave, startMatch, tick } from '../src/room.js';

export const MAX_ROOMS = 100; // this server carries 500, but nginx in front of it has 2048 lines for all our websites, and a player takes two
const HOST_AWAY = 300; // seconds a room is kept for one who went to send the link to his friend

/** random: () => [0, 1); makeToken: a new secret word every time. */
export function createLobby({ random = Math.random, makeToken = () => crypto.randomUUID(), maxRooms = MAX_ROOMS } = {}) {
  return { rooms: new Set(), waiting: new Map(), quick: null, seats: new Map(), random, makeToken, maxRooms };
}

const isBusy = ({ place }) => Boolean(place);

export function quickMatch(lobby, player, now) {
  if (isBusy(player)) return;
  if (lobby.quick) {
    const host = lobby.quick;
    lobby.quick = null;
    begin(lobby, { host, guest: player, overs: QUICK_OVERS, isFriend: false }, now);
    return;
  }
  if (isFull(lobby)) return player.send(['full']);
  lobby.quick = player;
  player.place = { kind: 'quick' };
  player.send(['waiting', null]);
}

export function createPrivate(lobby, player, overs) {
  if (isBusy(player) || !OVERS.includes(overs)) return;
  if (isFull(lobby)) return player.send(['full']);
  let code = makeCode(lobby.random);
  while (lobby.waiting.has(code)) code = makeCode(lobby.random);
  const token = lobby.makeToken();
  lobby.waiting.set(code, { host: player, overs, token, awaySince: null });
  lobby.seats.set(token, { code });
  player.place = { kind: 'waiting', code };
  player.send(['seat', token, true]);
  player.send(['waiting', code]);
}

export function joinByCode(lobby, player, text, now) {
  if (isBusy(player)) return;
  const code = cleanCode(text);
  const waiting = lobby.waiting.get(code);
  if (!waiting) return player.send(['nocode']);
  lobby.waiting.delete(code);
  begin(lobby, { ...waiting, guest: player, isFriend: true }, now);
}

const isFull = (lobby) => lobby.rooms.size + lobby.waiting.size >= lobby.maxRooms;

function begin(lobby, { host, guest, overs, token = lobby.makeToken(), awaySince = null, isFriend }, now) {
  const room = createRoom({ overs, players: [host, guest], random: lobby.random });
  lobby.rooms.add(room);
  room.tokens = [token, lobby.makeToken()];
  [host, guest].forEach((player, index) => {
    player.place = { kind: 'room', room, index };
    lobby.seats.set(room.tokens[index], { room, index });
    player.send(['seat', room.tokens[index], isFriend]);
  });
  startMatch(room, now);
  if (awaySince !== null) goAway(room, 0, now);
}

/** A page whose line broke has a new one and wants its place again. */
export function takeBack(lobby, player, token, now) {
  if (isBusy(player)) return;
  const seat = lobby.seats.get(token);
  if (seat?.code) {
    const waiting = lobby.waiting.get(seat.code);
    Object.assign(waiting, { host: player, awaySince: null });
    player.place = { kind: 'waiting', code: seat.code };
    player.send(['waiting', seat.code]);
  } else if (seat) {
    player.place = { kind: 'room', ...seat };
    comeBack(seat.room, seat.index, player, now);
  } else player.send(['gone']);
}

/** The line is gone. Its place is kept for a while. */
export function loseLine(lobby, player, now) {
  const { place } = player;
  if (place?.kind === 'quick' && lobby.quick === player) lobby.quick = null;
  const waiting = place?.kind === 'waiting' && lobby.waiting.get(place.code);
  if (waiting && waiting.host === player) waiting.awaySince = now;
  // unless he is already back on another line
  if (place?.kind === 'room' && place.room.players[place.index] === player) goAway(place.room, place.index, now);
}

/** He does not want any more. */
export function leaveAll(lobby, player) {
  const { place } = player;
  player.place = null;
  if (place?.kind === 'quick' && lobby.quick === player) lobby.quick = null;
  if (place?.kind === 'waiting') closeWaiting(lobby, place.code);
  if (place?.kind === 'room' && place.room.players[place.index] === player) leave(place.room, place.index);
}

function closeWaiting(lobby, code) {
  lobby.seats.delete(lobby.waiting.get(code)?.token);
  lobby.waiting.delete(code);
}

/** Any message of a page but its pings. */
export function handle(lobby, player, message, now) {
  const [type, value] = message;
  if (type === 'quick') quickMatch(lobby, player, now);
  else if (type === 'create') createPrivate(lobby, player, value);
  else if (type === 'join') joinByCode(lobby, player, value, now);
  else if (type === 'back') takeBack(lobby, player, value, now);
  else if (type === 'leave') leaveAll(lobby, player);
  else if (player.place?.kind === 'room') {
    const { room, index } = player.place;
    if (room.players[index] !== player) return;
    if (type === 'hidden') goAway(room, index, now);
    else if (type === 'shown') { if (room.away[index] !== null) comeBack(room, index, player, now); } else hear(room, index, message, now);
  }
}

export function tickAll(lobby, now) {
  for (const [code, { awaySince }] of lobby.waiting) if (awaySince !== null && now - awaySince > HOST_AWAY) closeWaiting(lobby, code);
  for (const room of lobby.rooms) {
    tick(room, now);
    room.tokens.forEach((token, i) => { if (room.players[i] === null) lobby.seats.delete(token); });
    if (room.players.every((player) => player === null)) lobby.rooms.delete(room);
  }
}
