// One online room, with no DOM and no network: the same world and bots as the offline game, kept full. Every slot
// is a snake; a slot is a bot until a real player takes it. When a player joins, a bot goes at once (a waiting bot
// if there is one, else the smallest living bot, whose body turns into food as for any death). When a player leaves,
// their snake dies the same way and the slot turns back into a bot. The room never ends (endless .io play).
import { DT, createWorld, addSnake, spawnPoint, revive, step, kill, steerTo, setBoost } from '../src/sim.js';
import { SKILLS, createBrain, thinkBot } from '../src/bots.js';

export const ROOM_SIZE = 12; // snakes in a room, players and bots together (the offline solo match has 12 too)
const SLOT_SKILLS = [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2]; // the bot skill of each slot (0 easy, 1 normal, 2 hard)
const BOT_RESPAWN = 2.5; // seconds a dead bot stays away
const NAME_MAX = 14;
// bot names look like players' names, so a room never feels empty
const BOT_NAMES = ['Raju', 'NightOwl', 'sneha_07', 'Viper', 'Kabir', 'zuzu', 'Mamba', 'Arjun_X', 'Kaali', 'pixelboi', 'Noor', 'TheGhost', 'Ishaan', 'lil_nag', 'Meera', 'Shadow99', 'Rohan', 'Kobra'];

export function createRoom(seed = 1) {
  const world = createWorld(seed);
  const room = { world, brains: new Map(), downAt: new Map() };
  for (let slot = 0; slot < ROOM_SIZE; slot++) {
    const snake = addSnake(world, { ...spawnPoint(world), look: slot, mass: 10 + Math.floor(world.random() * 30) });
    makeBot(room, snake);
  }
  return room;
}

export const humanCount = (room) => room.world.snakes.filter((s) => s.isHuman).length;
export const hasSpace = (room) => humanCount(room) < ROOM_SIZE;

/** A real player takes a bot's slot; returns their snake (alive, small, at a clear spot), or null when full. */
export function joinRoom(room, name) {
  const bot = botToReplace(room);
  if (!bot) return null;
  room.brains.delete(bot);
  room.downAt.delete(bot);
  if (bot.alive) kill(room.world, bot, 'left');
  bot.isHuman = true;
  bot.name = cleanName(name);
  reborn(room, bot);
  return bot;
}

/** The player is gone: their snake dies (it turns into food) and the slot is a bot again. */
export function leaveRoom(room, snake) {
  if (snake.alive) kill(room.world, snake, 'left');
  makeBot(room, snake);
  room.downAt.set(snake, room.world.time);
}

/** A dead player plays again: small, at a clear spot. */
export function respawnPlayer(room, snake) {
  if (snake.alive || !snake.isHuman) return;
  reborn(room, snake);
}

/** A player's controls from the network: angle in radians (or null = keep going), boost on or off. */
export function controlPlayer(snake, angle, boost) {
  if (!snake.alive) return;
  if (Number.isFinite(angle)) steerTo(snake, angle);
  setBoost(snake, boost === true);
}

/** One fixed step: bots think, the world moves, dead bots come back after a while. */
export function tickRoom(room, dt = DT) {
  const { world, brains, downAt } = room;
  for (const [bot, brain] of brains) if (bot.alive) thinkBot(world, bot, brain, dt);
  step(world, dt);
  for (const e of world.events) if (e.type === 'death' && brains.has(e.snake)) downAt.set(e.snake, world.time);
  for (const [bot, t] of downAt) {
    if (world.time - t < BOT_RESPAWN) continue;
    reborn(room, bot);
    downAt.delete(bot);
  }
}

/** The longest living snakes: [{ id, name, mass }], longest first. */
export function leaderboard(room, count = 10) {
  return room.world.snakes
    .filter((s) => s.alive)
    .sort((a, b) => b.mass - a.mass)
    .slice(0, count)
    .map((s) => ({ id: s.id, name: s.name, mass: Math.round(s.mass) }));
}

/** Small again at a clear spot. life counts the lives, so the page knows to grow a fresh body (online protocol). */
function reborn(room, snake) {
  snake.kills = 0;
  snake.life = (snake.life ?? 0) + 1;
  revive(snake, spawnPoint(room.world));
}

function makeBot(room, snake) {
  snake.isHuman = false;
  // a name nobody in the room has now (the list is longer than a room)
  const taken = new Set(room.world.snakes.filter((s) => s !== snake).map((s) => s.name));
  const free = BOT_NAMES.filter((n) => !taken.has(n));
  snake.name = free[Math.floor(room.world.random() * free.length)];
  room.brains.set(snake, createBrain(SKILLS[SLOT_SKILLS[snake.id]], room.world.random));
}

/** A bot waiting to come back costs nothing to take; else the smallest living bot (the least missed). */
function botToReplace(room) {
  const bots = [...room.brains.keys()];
  return bots.find((b) => !b.alive) ?? bots.sort((a, b) => a.mass - b.mass)[0] ?? null;
}

/** Printable characters only, trimmed, at most NAME_MAX; an empty name becomes "Player". */
function cleanName(name) {
  const clean = String(name ?? '').replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim().slice(0, NAME_MAX);
  return clean || 'Player';
}
