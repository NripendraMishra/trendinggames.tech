// Which room a new player goes to: the room with the most real players that still has space, so players meet each
// other instead of each sitting alone with bots; a new room only when every room is full.
import { createRoom, hasSpace, humanCount } from './room.js';

export function createLobby(seed = 1) {
  return { rooms: [], nextSeed: seed };
}

export function roomForNewPlayer(lobby) {
  const open = lobby.rooms.filter(hasSpace).sort((a, b) => humanCount(b) - humanCount(a));
  if (open.length) return open[0];
  const room = createRoom(lobby.nextSeed++);
  lobby.rooms.push(room);
  return room;
}

/** Rooms with no real player left are closed (they cost CPU for nobody). */
export function closeEmptyRooms(lobby) {
  lobby.rooms = lobby.rooms.filter((room) => humanCount(room) > 0);
}
