// One match: 8 karts (the player + 7 bots), a 3-second countdown, 3 minutes of battle, then the standings.
// Score = knockouts. Ties: fewer wrecks, then more damage dealt. The player wins by finishing in the top WIN_PLACES.
// No DOM: main.js runs it, the check scripts run it in node.
import { DT, createWorld, addKart, step } from './sim.js';
import { createBrain, botInput } from './bots.js';

export const MATCH_TIME = 180;
export const COUNTDOWN = 3;
export const WIN_PLACES = 3;
export const BOT_NAMES = ['Bolt', 'Nitro', 'Dash', 'Rex', 'Zippy', 'Turbo', 'Comet'];

/**
 * opts: arena, seed, bots (how many, max 7), skill (bot skill), time (match seconds),
 * playerBot (a skill name: a bot drives the player's kart too; for the check scripts).
 */
export function createMatch({ arena, seed = (Math.random() * 1e9) | 0, bots = 7, skill = 'normal', time = MATCH_TIME, playerBot = null }) {
  const world = createWorld(arena, seed);
  const st = arena.starts;
  const player = addKart(world, { ...st[0], color: 0, num: 1, name: 'You' });
  const brains = [];
  for (let i = 1; i <= bots; i++) {
    const k = addKart(world, { ...st[i], color: i, num: i + 1, name: BOT_NAMES[i - 1] });
    brains.push(createBrain(k, skill, seed * 31 + i));
  }
  return {
    world,
    player,
    brains,
    playerBrain: playerBot ? createBrain(player, playerBot, seed * 17 + 5) : null,
    phase: 'count', // 'count' -> 'race' -> 'end'
    count: COUNTDOWN,
    time,
    feed: [], // knockouts: { t, by, kart }
    result: null, // the standings when the time ran out
  };
}

/** One fixed step of the match. playerInput = the player's keys (ignored with a playerBot). */
export function stepMatch(m, playerInput) {
  const w = m.world;
  if (m.phase === 'count') {
    m.count -= DT;
    if (m.count <= 0) {
      m.count = 0;
      m.phase = 'race';
    }
    step(w, []);
    return;
  }
  if (m.phase === 'race') {
    const inputs = [m.playerBrain ? { ...botInput(w, m.playerBrain, DT), ...(playerInput.use ? { use: true } : null) } : playerInput];
    for (const b of m.brains) inputs[b.k.id] = botInput(w, b, DT);
    step(w, inputs);
    for (const e of w.events) if (e.type === 'ko') m.feed.push({ t: w.t, by: e.by, kart: e.kart });
    m.time -= DT;
    if (m.time <= 0) {
      m.time = 0;
      m.phase = 'end';
      m.endAt = w.t;
      m.result = standings(m);
    }
    return;
  }
  step(w, []); // after the flag everyone rolls to a stop
}

/** Karts from first to last. */
export function standings(m) {
  return [...m.world.karts].sort((a, b) => b.ko - a.ko || a.wrecks - b.wrecks || b.dealt - a.dealt || a.id - b.id);
}

export const placeOf = (m, k) => standings(m).indexOf(k) + 1;
export const playerWon = (m) => placeOf(m, m.player) <= WIN_PLACES;
