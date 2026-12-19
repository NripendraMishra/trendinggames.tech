// One online match: the offline game's own rules, with a real player or a bot in each seat.
// No rooms and no network here.
import { createBot } from '../src/bot.js';
import { createMatch, pickStarts, stepMatch } from '../src/match.js';
import { BOT_NAMES } from '../src/names.js';
import { SEATS } from '../src/protocol.js';
import { createRound, stepRound } from '../src/round.js';
import { packEvent, packMatch } from '../src/snapshot.js';
import { addInputs, createInputLine, nextInput } from './input-line.js';

const STANDS_IN_AFTER = { silent: 3, idle: 20 }; // seconds without a word from the page; without a touch of the controls
const SHELTER = { time: 10, safe: 0.5 }; // seconds: so long no paint sticks to one who has not touched the controls yet

/** yard: { arena, navMap }, shared by all matches. players: up to SEATS of them, each takes the seat of its place. */
export function createBout(yard, players, random) {
  const bout = {
    yard, random,
    match: createMatch(yard.arena, pickStarts(yard.arena, SEATS)),
    round: createRound(SEATS),
    seats: [],
    controls: [], // of the last step
    events: [], // packed, since the last snapshot
    steps: 0,
  };
  bout.match.players.forEach((_, i) => {
    if (players[i]) seatPlayer(bout, i, players[i]);
    else seatBot(bout, i);
  });
  return bout;
}

const createMind = ({ yard, random }) => createBot(yard.navMap, yard.arena, random);

/** isStoodIn: the bot plays for the player. shelter: seconds left of it. */
function seatPlayer(bout, i, player) {
  bout.seats[i] = { player, name: player.name, bot: null, line: createInputLine(bout.match.players[i]), idleFor: 0, isStoodIn: false, shelter: SHELTER.time };
}

function seatBot(bout, i) {
  const taken = bout.seats.filter(Boolean).map(({ name }) => name);
  bout.seats[i] = { player: null, name: BOT_NAMES.find((name) => !taken.includes(name)), bot: createMind(bout), line: null };
}

/** A player comes into a match that is on, in the place of a bot, if there is one who still has its own colour. */
export function joinBout(bout, player) {
  const seat = bout.seats.findIndex(({ player: taken }, i) => !taken && bout.match.players[i].paint.team === i);
  if (seat < 0) return false;
  seatPlayer(bout, seat, player);
  Object.assign(bout.round.scores[seat], { points: 0, taken: 0 }); // the bot's, not theirs
  return true;
}

/** A bot plays for a player who is silent or asleep, until the player touches the controls again. */
function watchSeat(bout, i, input, dt) {
  const seat = bout.seats[i];
  if (input.isAwake) {
    Object.assign(seat, { idleFor: 0, isStoodIn: false, bot: null, shelter: 0 });
    return;
  }
  seat.idleFor += dt;
  if (seat.shelter > 0) {
    seat.shelter -= dt;
    const player = bout.match.players[i];
    player.safe = Math.max(player.safe, SHELTER.safe);
  }
  if (seat.isStoodIn || (seat.line.dryFor * dt < STANDS_IN_AFTER.silent && seat.idleFor < STANDS_IN_AFTER.idle)) return;
  seat.isStoodIn = true;
  seat.bot = createMind(bout);
}

const seatOf = (bout, player) => bout.seats.findIndex((seat) => seat.player === player);

/** A bot goes on in the place of a player who left, with the same paint and points. Not for the last player. */
export const leaveBout = (bout, player) => seatBot(bout, seatOf(bout, player));

export const playersOf = (bout) => bout.seats.map(({ player }) => player).filter(Boolean);

/** [name, isBot] for each seat. */
export const peopleOf = (bout) => bout.seats.map(({ name, player }) => [name, player ? 0 : 1]);

/** What a player's page did: a list of inputs, see readInputs in protocol.js. */
export const play = (bout, player, inputs) => addInputs(bout.seats[seatOf(bout, player)].line, inputs);

/** One fixed step. */
export function stepBout(bout, dt) {
  const { match, round, seats } = bout;
  const inputs = seats.map(({ line }) => line && nextInput(line));
  inputs.forEach((input, i) => { if (input) watchSeat(bout, i, input, dt); });
  bout.controls = seats.map(({ bot }, i) => (bot ? bot.control(match.players[i], match, dt) : inputs[i]));
  const events = stepMatch(match, bout.controls, dt);
  stepRound(round, match.players, events, dt);
  bout.events.push(...events.map(packEvent));
  bout.steps++;
}

const stateOf = ({ match, round, controls }) => packMatch(match, round, controls);

/** Sends every player the match as it is now. */
export function sendSnapshot(bout) {
  const state = stateOf(bout);
  for (const seat of bout.seats) if (seat.player) tell(seat, state, bout.events);
  bout.events = [];
}

const tell = ({ player, line, isStoodIn }, state, events) => player.send(['s', line.answered, state, events, isStoodIn ? 1 : 0]);

/** The match as it is, for one player who missed the last snapshots. */
export const sendSnapshotTo = (bout, player) => tell(bout.seats[seatOf(bout, player)], stateOf(bout), []);

/** ['start', ...] for one player. */
export const sendStart = (bout, player) => player.send(['start', seatOf(bout, player), peopleOf(bout)]);
