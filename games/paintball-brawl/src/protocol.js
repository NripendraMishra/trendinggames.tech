// The online messages, shared by the server and the page, with no DOM and no network. Messages are small JSON arrays:
// [type, ...fields]. A seat is a player's number in the match, 0 to 9, and the colour it begins with.
//
// page → server:  ['quick', name]                play with whoever is there
//                 ['create', name]               open a room for friends; the answer carries its code
//                 ['join', code, name]           join a friend's room
//                 ['start']                      the host of a friends' room starts the match
//                 ['again']                      after a match: on to the next one in the same room
//                 ['leave']                      out of the room, whatever it is doing
//                 ['play', number, ...inputs]    one input for each step of the page's clock, numbered on from there;
//                                                see packInput
//                 ['back', key]                  on a new line, after the old one broke: the same player again
//                 ['ping', clientTime]
// server → page:  ['room', people, you, code, host, secondsLeft, matchLeft]   waiting; people: [name, where],
//                                                where: see AT; you and host: places in that list. Quick match: code,
//                                                host and matchLeft are null. Friends' room: secondsLeft is null, and
//                                                matchLeft is the time of the match that is on, null if there is none
//                 ['no', reason]                 'server' = no room left, 'code' = no such room, 'full' = that room is,
//                                                'gone' = the player has no place here any more
//                 ['key', key]                   what 'back' needs; only this page knows it
//                 ['back']                       welcome back; what the player's place is follows
//                 ['start', you, people]         people: [name, isBot] for each seat
//                 ['who', people]                somebody came or left
//                 ['s', answered, match, events, isStoodIn]   SNAPSHOT_EVERY steps: the match (snapshot.js) after the
//                                                input with the number `answered`, what happened since the last one, and
//                                                1 while a bot plays for this player
//                 ['over', result]               that of round.js; the last snapshot came just before
//                 ['pong', clientTime]
export const PATH = '/paintball-brawl-ws';
export const SEATS = 10;
export const QUICK_WAIT = 10; // seconds a quick match waits for more players before bots fill it
export const SNAPSHOT_EVERY = 3; // steps, so 20 a second
export const AT = { ready: 0, playing: 1, result: 2, away: 3 }; // where somebody in a room is
export const PING_EVERY = 2; // seconds between a page's pings
export const SILENT_LIMIT = 20; // seconds a page may say nothing before the server drops it
export const AWAY_LIMIT = 60; // seconds a player whose line broke keeps the seat
export const NAME_MAX = 14;

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O: easy to read out to a friend
export const CODE_LENGTH = 4;
const NO_NAME = 'Player';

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

// Numbers travel as whole ones: tenths of a full push, thousandths of a radian, centimetres.
const PUSH = 10;
const ANGLE = 1000;
const LENGTH = 100;
const BUTTONS = { isJumping: 1, isFiring: 2, isAwake: 4 }; // isAwake: the player has touched a key or the mouse
const STEEPEST = 1.2; // radians up or down
const FARTHEST = 1000; // metres: only a broken message aims further
const MOST_INPUTS = 12; // in one message

const limit = (value, most) => Math.max(-most, Math.min(most, value));
const whole = (value, most) => (Number.isFinite(value) ? Math.round(limit(value, most)) : 0);
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** An input as a row of whole numbers: [ahead, aside, buttons, yaw, pitch] and, when it fires, the aim: x, y, z. */
export function packInput(input) {
  const buttons = Object.entries(BUTTONS).reduce((sum, [name, bit]) => sum + (input[name] ? bit : 0), 0);
  const { ahead, aside, yaw, pitch, aim } = input;
  const row = [ahead * PUSH, aside * PUSH, buttons, wrapAngle(yaw) * ANGLE, pitch * ANGLE];
  if (input.isFiring) row.push(aim.x * LENGTH, aim.y * LENGTH, aim.z * LENGTH);
  return row.map(Math.round);
}

/** The way back, safe for any row: the controls of match.js and isAwake. The page plays by these numbers too. */
export function unpackInput([ahead, aside, buttons, yaw, pitch, ...aim]) {
  const pressed = Object.entries(BUTTONS).map(([name, bit]) => [name, (buttons & bit) !== 0]);
  const [x, y, z] = [0, 1, 2].map((axis) => whole(aim[axis], FARTHEST * LENGTH) / LENGTH);
  return {
    ahead: whole(ahead, PUSH) / PUSH, aside: whole(aside, PUSH) / PUSH,
    yaw: whole(yaw, Math.PI * ANGLE) / ANGLE, pitch: whole(pitch, STEEPEST * ANGLE) / ANGLE,
    ...Object.fromEntries(pressed), aim: { x, y, z },
  };
}

/** The fields of 'play' as a list of inputs, each with its number. Anything broken is left out. */
export function readInputs([first, ...rows]) {
  if (!Number.isSafeInteger(first)) return [];
  return rows.slice(0, MOST_INPUTS).flatMap((row, i) => (Array.isArray(row) ? [{ number: first + i, ...unpackInput(row) }] : []));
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
