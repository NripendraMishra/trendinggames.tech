// One online match: the offline game's own rules, with a real player or a bot at the wheel of each car.
// No rooms and no network here.
import { createWorld, IDLE } from '../src/world.js';
import { createMatch, isFighting, stepMatch } from '../src/match.js';
import { createBot, controlBot } from '../src/bot-brain.js';
import { SKILLS, TRAITS } from '../src/bot-traits.js';
import { rescueFighter } from '../src/fighter.js';
import { SEATS } from '../src/protocol.js';
import { packEvents, packMatch } from '../src/snapshot.js';
import { addInputs, createInputLine, nextInput } from './input-line.js';

const BOT_SKILL = SKILLS.normal;

/** yard: { arena, nav }, shared by all matches. players: up to SEATS of them, each takes the seat of its place. */
export function createBout(yard, players, random) {
  const world = createWorld(yard.arena, yard.arena.starts.slice(0, SEATS), random);
  const bout = {
    yard, random,
    match: createMatch(world),
    seats: world.fighters.map(() => ({ player: null, bot: null, line: null })),
    controls: world.fighters.map(() => IDLE), // of the last step
    events: [], // packed, since the last snapshot
    steps: 0,
  };
  bout.seats.forEach((seat, i) => {
    if (players[i]) Object.assign(seat, { player: players[i], line: createInputLine() });
    else seatBot(bout, i);
  });
  return bout;
}

function seatBot(bout, i) {
  const taken = bout.seats.map(({ bot }) => bot?.trait);
  const trait = TRAITS.find((each) => !taken.includes(each)); // there is one for every car but one: a match has a player
  const bot = createBot(bout.match.world.fighters[i], trait, BOT_SKILL, bout.yard.nav, bout.random);
  bout.seats[i] = { player: null, bot, line: null };
}

const seatOf = (bout, player) => bout.seats.findIndex((seat) => seat.player === player);

/** A bot drives on in the car of a player who left, with its health, items and points. Not for the last player. */
export const leaveBout = (bout, player) => seatBot(bout, seatOf(bout, player));

export const playersOf = (bout) => bout.seats.map(({ player }) => player).filter(Boolean);

/** [name, paint, isBot] for each seat. */
export const peopleOf = (bout) =>
  bout.seats.map(({ player, bot }) => (player ? [player.name, player.paint, 0] : [bot.trait.name, 0, 1]));

/** What a player's page did: a list of inputs, see readInputs in protocol.js. */
export const drive = (bout, player, inputs) => addInputs(bout.seats[seatOf(bout, player)].line, inputs);

/** One fixed step. */
export function stepBout(bout, dt) {
  const { match, seats, yard } = bout;
  const { world } = match;
  const bots = seats.map(({ bot }) => bot).filter(Boolean);
  const inputs = seats.map(({ line }) => line && nextInput(line)); // in the countdown too: a click before GO is no throw
  bout.controls = world.fighters.map(() => IDLE);
  stepMatch(match, () => {
    bout.controls = seats.map(({ bot }, i) => (bot ? controlBot(bot, bots, world, dt) : inputs[i]));
    return bout.controls;
  }, dt);
  inputs.forEach((input, i) => { if (input?.isResetting && isFighting(match)) rescueFighter(world.fighters[i], yard.arena); });
  bout.events.push(...packEvents(match));
  bout.steps++;
}

/** Sends every player the match as it is now. */
export function sendSnapshot(bout) {
  const state = packMatch(bout.match, bout.controls);
  for (const { player, line } of bout.seats) player?.send(['s', line.answered, state, bout.events]);
  bout.events = [];
}
