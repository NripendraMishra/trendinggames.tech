// Headless checks of the online rooms (no network): a room is always full, a joining player takes a bot's place
// (waiting bot first, else the smallest, whose body turns into food), leaving gives the slot back to a bot, names
// are cleaned, the lobby fills rooms before opening new ones, and a room's step is cheap enough for a small server.
// Run: npm run check-room
import { DT } from '../src/sim.js';
import { ROOM_SIZE, createRoom, joinRoom, leaveRoom, respawnPlayer, controlPlayer, tickRoom, leaderboard, humanCount } from '../server/room.js';
import { createLobby, roomForNewPlayer, closeEmptyRooms, MAX_ROOMS } from '../server/lobby.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const run = (room, seconds) => {
  for (let i = 0; i < seconds / DT; i++) tickRoom(room);
};
const foodValue = (world) => world.food.reduce((sum, f) => sum + (f.drop ? f.value : 0), 0);

// a fresh room is full of bots and they play
{
  const room = createRoom(3);
  check(room.world.snakes.length === ROOM_SIZE && humanCount(room) === 0 && room.brains.size === ROOM_SIZE, `a new room has ${ROOM_SIZE} bots and no players`);
  run(room, 20);
  check(room.world.snakes.every((s) => s.name), 'every bot has a player-like name');
  const players = [joinRoom(room, 'p1'), joinRoom(room, 'p2')];
  players.forEach((p) => leaveRoom(room, p)); // their slots get new bot names
  const names = room.world.snakes.map((s) => s.name);
  check(new Set(names).size === names.length, 'no two snakes in a room share a name');
}

// joining: the smallest living bot goes at once and its body turns into food; the player is alive and small
{
  const room = createRoom(4);
  run(room, 2);
  for (const s of room.world.snakes) if (!s.alive) room.downAt.set(s, -99); // make sure every bot is alive
  run(room, DT);
  const alive = room.world.snakes.filter((s) => s.alive);
  const smallest = alive.reduce((a, b) => (a.mass <= b.mass ? a : b));
  const smallestMass = smallest.mass;
  const dropsBefore = foodValue(room.world);
  const player = joinRoom(room, 'Nrip');
  check(player === smallest, 'a joining player takes the smallest living bot\'s slot');
  check(player.alive && player.isHuman && player.mass === 10 && player.name === 'Nrip', 'the player starts alive, small and named');
  check(foodValue(room.world) - dropsBefore > smallestMass * 0.7, 'the bot that went left its body as food');
  check(room.world.snakes.length === ROOM_SIZE && room.brains.size === ROOM_SIZE - 1, 'the room stays at the same size, one bot fewer');
}

// joining: a bot waiting to come back is taken first (nothing has to die)
{
  const room = createRoom(5);
  const waiting = room.world.snakes[6];
  waiting.alive = false;
  room.downAt.set(waiting, room.world.time);
  const player = joinRoom(room, 'A');
  check(player === waiting && !room.downAt.has(player), 'a joining player takes a waiting bot\'s slot first');
}

// a full room says no; leaving gives the slot back to a bot that comes back after a while
{
  const room = createRoom(6);
  const players = [];
  for (let i = 0; i < ROOM_SIZE; i++) players.push(joinRoom(room, `p${i}`));
  check(players.every(Boolean) && humanCount(room) === ROOM_SIZE && room.brains.size === 0, 'a room can be all players, with no bots');
  check(joinRoom(room, 'late') === null, 'a full room turns the next player away');
  const gone = players[3];
  leaveRoom(room, gone);
  check(!gone.alive && !gone.isHuman && room.brains.has(gone), 'a leaving player\'s snake dies and the slot is a bot again');
  run(room, 3);
  check(gone.alive, 'that bot comes back after a short wait');
}

// a dead player stays dead (no bot takes over) until they play again; controls only reach a living snake
{
  const room = createRoom(7);
  const player = joinRoom(room, 'B');
  controlPlayer(player, Math.PI, true);
  check(player.want === Math.PI && player.boost === true, 'controls steer and boost the player');
  controlPlayer(player, NaN, 'yes');
  check(player.want === Math.PI && player.boost === false, 'bad control values are ignored (angle) or count as off (boost)');
  player.x = room.world.radius + 50; // into the wall
  run(room, DT);
  check(!player.alive, 'the player dies at the wall');
  run(room, 5);
  check(!player.alive && player.isHuman && !room.brains.has(player), 'a dead player is not brought back by itself, nor taken by a bot');
  respawnPlayer(room, player);
  check(player.alive && player.mass === 10, 'the player plays again, small');
}

// names: odd characters go, long names are cut, an empty name is "Player"
{
  const room = createRoom(8);
  check(joinRoom(room, '  <b>Bad</b>\u0000 ').name === 'bBadb', 'tags and control characters are taken out of names');
  check(joinRoom(room, 'नाग राज').name === 'नाग राज', 'names in other scripts are kept');
  check(joinRoom(room, 'x'.repeat(40)).name.length === 14 && joinRoom(room, '   ').name === 'Player', 'long names are cut, empty ones become "Player"');
  const top = leaderboard(room, 5);
  check(top.length === 5 && top.every((e, i) => i === 0 || top[i - 1].mass >= e.mass), 'the leaderboard lists the longest first');
}

// the lobby: players go to the busiest room with space; a new room only when all are full; empty rooms close
{
  const lobby = createLobby();
  const first = roomForNewPlayer(lobby);
  joinRoom(first, 'a');
  check(roomForNewPlayer(lobby) === first && lobby.rooms.length === 1, 'the second player goes to the room with a player in it');
  for (let i = 1; i < ROOM_SIZE; i++) joinRoom(first, `a${i}`);
  const second = roomForNewPlayer(lobby);
  check(second !== first && lobby.rooms.length === 2, 'a new room opens when the room is full');
  closeEmptyRooms(lobby);
  check(lobby.rooms.length === 1 && lobby.rooms[0] === first, 'a room with no players closes');
}

// the cap: when every allowed room is full, no new room opens (the server tells the page, which plays offline)
{
  const lobby = createLobby(1, 2);
  for (let r = 0; r < 2; r++) {
    const room = roomForNewPlayer(lobby);
    for (let i = 0; i < ROOM_SIZE; i++) joinRoom(room, `r${r}p${i}`);
  }
  check(roomForNewPlayer(lobby) === null && lobby.rooms.length === 2, 'no room for a new player when every allowed room is full');
  leaveRoom(lobby.rooms[0], lobby.rooms[0].world.snakes.find((s) => s.isHuman));
  check(roomForNewPlayer(lobby) === lobby.rooms[0], 'a slot that frees up is taken by the next player');
  check(MAX_ROOMS === 20, 'the live cap is 20 rooms (240 players)');
}

// cost: one second of play (60 steps) of a busy room, as the server will run it
{
  const room = createRoom(9);
  for (let i = 0; i < 4; i++) joinRoom(room, `p${i}`);
  run(room, 30); // warm up, let the snakes grow
  const t0 = performance.now();
  run(room, 10);
  const perStep = (performance.now() - t0) / (10 / DT);
  console.log(`one room step: ${perStep.toFixed(3)} ms (budget at 60 steps a second: 16.7 ms for all rooms)`);
  check(perStep < 1.5, 'one room\'s step costs under 1.5 ms (one busy room = under 9% of one CPU core)');
}

process.exit(failed ? 1 : 0);
