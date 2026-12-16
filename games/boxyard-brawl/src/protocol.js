// The online messages, shared by the server and the page, with no DOM and no network. Messages are small JSON arrays:
// [type, ...fields]. A seat is a car's number in the match, 0 to 4.
//
// page → server:  ['quick', name, paint]         play with whoever is there
//                 ['create', name, paint]        open a room for friends; the answer carries its code
//                 ['join', code, name, paint]    join a friend's room
//                 ['start']                      the host of a friends' room starts the match
//                 ['again']                      after a match: wait for the next one in the same room
//                 ['leave']                      out of the room, whatever it is doing
//                 ['drive', number, ...inputs]   one input for each step of the page's clock, numbered on from there:
//                                                [throttle, steer, buttons] or [throttle, steer, buttons, ahead];
//                                                buttons: see BUTTONS; ahead = metres to throw, none on a phone
//                 ['back', key]                  on a new line, after the old one broke: the same player again
//                 ['ping', clientTime]
// server → page:  ['room', people, you, code, host, secondsLeft, matchLeft]   waiting; people: [name, paint, where],
//                                                where: see AT; you and host: places in that list. Quick match: code,
//                                                host and matchLeft are null. Friends' room: secondsLeft is null, and
//                                                matchLeft is the time of the match that is on, null if there is none
//                 ['no', reason]                 'server' = no room left, 'code' = no such room, 'full' = that room is,
//                                                'gone' = the player has no place here any more
//                 ['key', key]                   what 'back' needs; only this page knows it
//                 ['back']                       welcome back; what the player's place is follows
//                 ['start', you, people]         people: [name, paint, isBot] for each seat
//                 ['who', people]                somebody left and a bot drives on
//                 ['s', answered, match, events, isStoodIn]   SNAPSHOT_EVERY steps: the match (snapshot.js) after the
//                                                input with the number `answered`, what happened since the last one, and
//                                                1 while a bot drives for this player
//                 ['over', winner, scores, wrecks]   a seat, then a number for each seat
//                 ['pong', clientTime]
import { NAME_MAX, PAINT_STARS } from './progress.js';

export const PATH = '/boxyard-brawl-ws';
export const SEATS = 5;
export const QUICK_WAIT = 10; // seconds a quick match waits for more players before bots fill it
export const SNAPSHOT_EVERY = 3; // steps, so 20 a second
export const AT = { ready: 0, playing: 1, result: 2, away: 3 }; // where somebody in a room is
export const PING_EVERY = 2; // seconds between a page's pings
export const SILENT_LIMIT = 20; // seconds a page may say nothing before the server drops it
export const AWAY_LIMIT = 60; // seconds a player whose line broke keeps the seat

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O: easy to read out to a friend
export const CODE_LENGTH = 4;
const NO_NAME = 'Player';
const FARTHEST_THROW = 100; // metres: more than anything flies, so only a broken message is cut

/** random: () => 0..1. */
export const makeCode = (random) =>
  Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]).join('');

/** A code as typed or pasted, in any case and with spaces. */
export const cleanCode = (text) => String(text ?? '').slice(0, 20).toUpperCase().replace(/\s+/g, '');

/** A name that is safe to show: one line, no invisible characters, not too long. */
export function cleanName(text) {
  const plain = String(text ?? '').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim();
  return [...plain].slice(0, NAME_MAX).join('').trim() || NO_NAME;
}

export const cleanPaint = (value) => (Number.isInteger(value) && value >= 0 && value < PAINT_STARS.length ? value : 0);

const BUTTONS = { isDrifting: 1, isUsing: 2, isSwapping: 4, isResetting: 8 };
const MOST_INPUTS = 12; // in one message

const hundredths = (value) => Math.round(value * 100) / 100;
const asShare = (value) => (Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0);

/** An input as the server will read it: the page has to drive by the same numbers. */
export const roundInput = (input) => ({
  ...input, throttle: hundredths(input.throttle), steer: hundredths(input.steer),
  ahead: input.isUsing && Number.isFinite(input.ahead) ? hundredths(input.ahead) : null,
});

export function packInput(input) {
  const buttons = Object.entries(BUTTONS).reduce((sum, [name, bit]) => sum + (input[name] ? bit : 0), 0);
  return [input.throttle, input.steer, buttons, ...(input.ahead === null ? [] : [input.ahead])];
}

/** Does the player do anything at all? */
export const isActive = (input) => input.throttle !== 0 || input.steer !== 0 || Object.keys(BUTTONS).some((name) => input[name]);

const readAhead = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(FARTHEST_THROW, value)) : null);

function readInput([throttle, steer, buttons, ahead], number) {
  const pressed = Object.entries(BUTTONS).map(([name, bit]) => [name, (buttons & bit) !== 0]);
  return { number, throttle: asShare(throttle), steer: asShare(steer), ...Object.fromEntries(pressed), ahead: readAhead(ahead) };
}

/** The fields of 'drive' as a list of inputs, each with its number. Anything broken is left out. */
export function readInputs([first, ...rows]) {
  if (!Number.isSafeInteger(first)) return [];
  return rows.slice(0, MOST_INPUTS).flatMap((row, i) => (Array.isArray(row) ? [readInput(row, first + i)] : []));
}

/** A message from the other side, or null when it is not a JSON array that starts with a known type. */
export function readMessage(text, types) {
  let message;
  try {
    message = JSON.parse(text);
  } catch {
    return null;
  }
  return Array.isArray(message) && types.includes(message[0]) ? message : null;
}
