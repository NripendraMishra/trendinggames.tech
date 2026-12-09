// One game of either mode, with no DOM: builds the world, the player snake(s) and the bots, runs the match rules
// and the rounds. The page (main.js) only turns input into controls and draws; headless checks drive it directly.
import { createWorld, addSnake, spawnPoint, steerTo, setBoost, step, revive } from './sim.js';
import { SKILLS, createBrain, thinkBot } from './bots.js';
import { createSolo, updateSolo, createParty, updateParty, nextRound } from './match.js';

export const MAX_PLAYERS = 4;
// bots: skill index per bot (0 easy, 1 normal, 2 hard)
const SOLO_BOTS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2];
const PARTY_BOTS = [0, 0, 1, 1]; // milder bots, so the players stay the stars
// party arena: grows with the players; food thicker than solo (2.5 per 10,000 sq px), as the camera shows more
const partyRadius = (players) => 1000 + 150 * players;
const PARTY_FOOD_DENSITY = 2.5e-4;
const BOT_RESPAWN = 2.5; // seconds a dead bot stays away (players get one life)
const ROUND_BREAK = 3; // seconds the round result shows before the next round starts

/** players = 1 (solo, vs bots) or 2 to MAX_PLAYERS (party, on one device). */
export function createGame(players, seed = 1) {
  const mode = players === 1 ? 'solo' : 'party';
  const game = { mode, playerCount: players, seed, match: mode === 'solo' ? createSolo() : createParty(players), breakTime: 0, roundBreak: ROUND_BREAK };
  buildRound(game);
  return game;
}

/** A fresh world for the match (solo) or for each round (2 Player). */
function buildRound(game) {
  const n = game.playerCount;
  const round = game.match.round ?? 1;
  const seed = game.seed + round * 7919;
  let world;
  const players = [];
  if (n === 1) {
    world = createWorld(seed);
    players.push(addSnake(world, { x: 0, y: 0, angle: -Math.PI / 2, look: 0 }));
  } else {
    const radius = partyRadius(n);
    world = createWorld(seed, { radius, foodCount: Math.round(radius * radius * PARTY_FOOD_DENSITY) });
    // evenly round a circle, each facing along it (not at the wall, not at each other)
    for (let i = 0; i < n; i++) {
      const at = Math.PI + (i * 2 * Math.PI) / n;
      players.push(addSnake(world, { x: Math.cos(at) * radius * 0.4, y: Math.sin(at) * radius * 0.4, angle: at + Math.PI / 2, look: i }));
    }
  }
  players.forEach((p, i) => (p.player = i + 1));
  const brains = new Map();
  (n === 1 ? SOLO_BOTS : PARTY_BOTS).forEach((skill, i) => {
    const bot = addSnake(world, { ...spawnPoint(world), look: players.length + i, mass: 10 + Math.floor(world.random() * 30) });
    brains.set(bot, createBrain(SKILLS[skill], world.random));
  });
  world.players = n; // looks 0 to n - 1 are the players' (the view keeps them for players only)
  Object.assign(game, { world, players, brains, downAt: new Map(), breakTime: 0 });
}

/**
 * One fixed step. controls[i] = { angle, boost } for player i (angle null = keep going straight).
 * The world keeps running after the match ends, so the arena stays alive behind the result.
 */
export function updateGame(game, dt, controls) {
  const { world, players, brains, match } = game;
  players.forEach((p, i) => {
    const c = controls[i];
    if (!p.alive || !c) return;
    if (c.angle !== null) steerTo(p, c.angle);
    setBoost(p, c.boost);
  });
  for (const [bot, brain] of brains) if (bot.alive) thinkBot(world, bot, brain, dt);
  step(world, dt);
  respawnBots(game);
  if (game.mode === 'solo') updateSolo(match, world, players[0], dt);
  else updateParty(match, players, dt);
  if (game.mode === 'party' && match.roundResult && !match.over) {
    game.breakTime += dt;
    if (game.breakTime >= game.roundBreak) {
      nextRound(match);
      buildRound(game);
    }
  }
}

function respawnBots(game) {
  const { world, brains, downAt } = game;
  for (const e of world.events) if (e.type === 'death' && brains.has(e.snake)) downAt.set(e.snake, world.time);
  for (const [bot, t] of downAt) {
    if (world.time - t < BOT_RESPAWN) continue;
    revive(bot, spawnPoint(world));
    downAt.delete(bot);
  }
}
