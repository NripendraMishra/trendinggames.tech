// Which room a new player goes to: the room with the most real players that still has space, so players meet each
// other instead of each sitting alone with bots; a new room only when every room is full.
import { createRoom, hasSpace, humanCount } from './room.js';

// 20 rooms = 240 players: about half of one core of the small VPS (npm run load-test), so the other sites on it
// keep the other core
export const MAX_ROOMS = 20;

export function createLobby(seed = 1, maxRooms = MAX_ROOMS) {
  return { rooms: [], nextSeed: seed, maxRooms };
}

/** The room for a player who joins, or null when every room is full and no more may open. */
export function roomForNewPlayer(lobby) {
  const open = lobby.rooms.filter(hasSpace).sort((a, b) => humanCount(b) - humanCount(a));
  if (open.length) return open[0];
  if (lobby.rooms.length >= lobby.maxRooms) return null;
  const room = createRoom(lobby.nextSeed++);
  lobby.rooms.push(room);
  return room;
}

/** Rooms with no real player left are closed (they cost CPU for nobody). */
export function closeEmptyRooms(lobby) {
  lobby.rooms = lobby.rooms.filter((room) => humanCount(room) > 0);
}
