// The online messages, shared by the server and the page, with no DOM and no network. Messages are small JSON arrays:
// [type, ...fields]. A seat is a car's number in the match, 0 to 4.
//
// page → server:  ['quick', name, paint]         play with whoever is there
//                 ['create', name, paint]        open a room for friends; the answer carries its code
//                 ['join', code, name, paint]    join a friend's room
//                 ['start']                      the host of a friends' room starts the match
//                 ['again']                      after a match: wait for the next one in the same room
//                 ['leave']                      out of the room, whatever it is doing
//                 ['drive', throttle, steer, isDrifting]   -1..1, -1..1, 0 or 1; holds until the next one
//                 ['use'] or ['use', x, z]       use the item in hand; x, z = the aimed spot, none on a phone
//                 ['swap']                       swap the two items
//                 ['reset']                      put a stuck car back on a start spot
//                 ['ping', clientTime]
// server → page:  ['room', code | null, names, you, secondsLeft | null]   waiting; the first name is the host.
//                                                code: friends' room only, secondsLeft: quick match only
//                 ['no', reason]                 'server' = no room left, 'code' = no such room,
//                                                'full' = that room is, 'playing' = its match is on
//                 ['start', you, people]         people: [name, paint, isBot] for each seat
//                 ['who', people]                somebody left and a bot drives on
//                 ['over', winner, scores, wrecks]   a seat, then a number for each seat
//                 ['pong', clientTime]
import { PAINT_STARS } from './progress.js';

export const PATH = '/boxyard-brawl-ws';
export const SEATS = 5;
export const QUICK_WAIT = 10; // seconds a quick match waits for more players before bots fill it
export const SILENT_LIMIT = 20; // seconds a page may say nothing before the server drops it

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O: easy to read out to a friend
const CODE_LENGTH = 4;
const NAME_MAX = 12;
const NO_NAME = 'Player';
const AIM_LIMIT = 500; // metres: far past the yard, so only a broken message is cut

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

const asShare = (value) => (Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0);

/** The fields of 'drive' as a car's controls. */
export const readDrive = ([throttle, steer, isDrifting]) =>
  ({ throttle: asShare(throttle), steer: asShare(steer), isDrifting: isDrifting === 1 });

/** The fields of 'use' as an aimed spot, or null when there is none. */
export function readAim([x, z]) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const limit = (value) => Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, value));
  return { x: limit(x), z: limit(z) };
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
