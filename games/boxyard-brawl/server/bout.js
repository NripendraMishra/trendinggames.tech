// One online match: the offline game's own rules, with a real player or a bot at the wheel of each car.
// No rooms and no network here.
import { createWorld } from '../src/world.js';
import { createMatch, isFighting, stepMatch } from '../src/match.js';
import { createBot, controlBot } from '../src/bot-brain.js';
import { SKILLS, TRAITS } from '../src/bot-traits.js';
import { rescueFighter } from '../src/fighter.js';
import { SEATS } from '../src/protocol.js';

const BOT_SKILL = SKILLS.normal;
const STANDING = { throttle: 0, steer: 0, isDrifting: false };

/** yard: { arena, nav }, shared by all matches. players: up to SEATS of them, each takes the seat of its place. */
export function createBout(yard, players, random) {
  const world = createWorld(yard.arena, yard.arena.starts.slice(0, SEATS));
  const bout = { yard, random, match: createMatch(world), seats: world.fighters.map(() => ({ player: null, bot: null })) };
  bout.seats.forEach((seat, i) => {
    if (players[i]) Object.assign(seat, { player: players[i], driving: STANDING, presses: {} });
    else seatBot(bout, i);
  });
  return bout;
}

function seatBot(bout, i) {
  const taken = bout.seats.map(({ bot }) => bot?.trait);
  const trait = TRAITS.find((each) => !taken.includes(each)); // there is one for every car but one: a match has a player
  const bot = createBot(bout.match.world.fighters[i], trait, BOT_SKILL, bout.yard.nav, bout.random);
  bout.seats[i] = { player: null, bot };
}

const seatOf = (bout, player) => bout.seats.findIndex((seat) => seat.player === player);

/** A bot drives on in the car of a player who left, with its health, items and points. Not for the last player. */
export const leaveBout = (bout, player) => seatBot(bout, seatOf(bout, player));

export const playersOf = (bout) => bout.seats.map(({ player }) => player).filter(Boolean);

/** [name, paint, isBot] for each seat. */
export const peopleOf = (bout) =>
  bout.seats.map(({ player, bot }) => (player ? [player.name, player.paint, 0] : [bot.trait.name, 0, 1]));

/** What a player's page says about its car; driving holds, a press counts for the next step only. */
export function drive(bout, player, controls) {
  bout.seats[seatOf(bout, player)].driving = controls;
}

/** aim: a spot { x, z }, or null to have one picked. */
export function pressUse(bout, player, aim) {
  Object.assign(bout.seats[seatOf(bout, player)].presses, { isUsing: true, aim });
}

export function pressSwap(bout, player) {
  bout.seats[seatOf(bout, player)].presses.isSwapping = true;
}

export function pressReset(bout, player) {
  if (isFighting(bout.match)) rescueFighter(bout.match.world.fighters[seatOf(bout, player)], bout.yard.arena);
}

/** One fixed step. */
export function stepBout(bout, dt) {
  const { match, seats } = bout;
  const bots = seats.map(({ bot }) => bot).filter(Boolean);
  const controlsOf = ({ bot, driving, presses }) => (bot ? controlBot(bot, bots, match.world, dt) : { ...driving, ...presses });
  stepMatch(match, () => seats.map(controlsOf), dt);
  for (const seat of seats) seat.presses = {}; // those of the countdown too: a click before GO is no throw
}
