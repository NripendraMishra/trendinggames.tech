// The page's copy of an online match. The player answers the keys at once; the server's word arrives a moment later, is
// put in place, and everything since then is played again on top of it. So the whole yard is always shown at the moment
// the player's shots will count, and what still differs is glided away. No screen and no socket here.
import { lookDirection } from './paint-gun.js';
import { predictStep } from './predict.js';
import { packInput, unpackInput } from './protocol.js';
import { unpackEvent, unpackMatch } from './snapshot.js';

const SEND_EVERY = 2; // steps
const LONGEST_GUESS = 45; // steps played ahead of the server: on a worse line the player has to wait for it
const GLIDE = { rate: 10, jump: 4 }; // per second; metres: past that it just stands there
const MOST_EVENTS = 60; // kept while the page is hidden: nobody wants to hear a whole minute at once
const AIM_AHEAD = 20; // metres along the look: where the others seem to aim
const EYES = 1.2;

const noGlide = () => ({ x: 0, y: 0, z: 0, yaw: 0 });
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** A match that has just begun on the server; seat: the player's own. send(message): to the server. */
export function createOnlineMatch({ match, round, seat, send }) {
  const { players } = match;
  let lastNumber = 0; // of the inputs
  let unanswered = []; // inputs the server has not used yet
  let unsent = [];
  let news = null; // the server's latest word
  let events = []; // from the server, not shown yet
  let held = players.map(() => ({ ahead: 0, aside: 0, isFiring: false })); // what everybody holds, as far as known
  let isStoodIn = false; // does a bot play for the player?
  const glides = players.map(noGlide);

  function controlsOf(player) {
    const { x, y, z, yaw, pitch } = player;
    const way = lookDirection(player);
    return { ...held[player.id], yaw, pitch, isJumping: false, aim: { x: x + way.x * AIM_AHEAD, y: y + EYES + way.y * AIM_AHEAD, z: z + way.z * AIM_AHEAD } };
  }

  /** The player's input counts, unless a bot plays and the player does nothing. */
  const controlsWith = (input) => players.map((player) => (player.id === seat && (!isStoodIn || input.isAwake) ? input : controlsOf(player)));

  function glideFrom({ id, x, y, z, yaw }, before) {
    const glide = glides[id];
    glide.x += before.x - x;
    glide.y += before.y - y;
    glide.z += before.z - z;
    glide.yaw = wrapAngle(glide.yaw + before.yaw - yaw);
    if (Math.hypot(glide.x, glide.y, glide.z) > GLIDE.jump) Object.assign(glide, noGlide());
  }

  /** The player's own shots and stains on the yard are shown as guessed, at once; all else is the server's to tell. */
  const isOwnGuess = (event) => (event.kind === 'shot' ? event.player : event.shooter) === seat && (event.kind === 'shot' || (event.kind === 'splash' && event.target === null));

  return {
    /** On a new line in the same match: what the old one swallowed is never answered. */
    resume() {
      [unanswered, unsent] = [[], []];
    },

    isStoodIn: () => isStoodIn,

    /** The fields of 's' from the server. */
    receive([answered, state, rows, stoodIn]) {
      news = { answered, state, isStoodIn: stoodIn === 1 };
      events = [...events, ...rows.map(unpackEvent)].slice(-MOST_EVENTS);
    },

    /** Before a step: puts the server's word in place. */
    catchUp(dt) {
      if (!news) return;
      const before = players.map(({ x, y, z, yaw }) => ({ x, y, z, yaw }));
      held = unpackMatch(news.state, match, round);
      unanswered = unanswered.filter(({ number }) => number > news.answered);
      ({ isStoodIn } = news);
      news = null;
      for (const input of unanswered) predictStep(match, round, controlsWith(input), dt);
      players.forEach((player) => glideFrom(player, before[player.id]));
    },

    /** One step with the player's controls (match.js, and isAwake). Returns what happened, as stepMatch does. */
    step(controls, dt) {
      let guessed = [];
      if (unanswered.length < LONGEST_GUESS) {
        const row = packInput(controls);
        const input = { ...unpackInput(row), number: ++lastNumber };
        unanswered.push(input);
        unsent.push(row);
        if (unsent.length >= SEND_EVERY) {
          send(['play', lastNumber - unsent.length + 1, ...unsent]);
          unsent = [];
        }
        guessed = predictStep(match, round, controlsWith(input), dt);
      }
      const happened = isStoodIn ? events : [...guessed.filter(isOwnGuess), ...events.filter((event) => !isOwnGuess(event))];
      events = [];
      return happened;
    },

    /** For each drawing. */
    fadeGlides(dt) {
      const kept = Math.exp(-GLIDE.rate * dt);
      for (const glide of glides) for (const key of Object.keys(glide)) glide[key] *= kept;
    },
    /** What to add to a player's place on the screen. */
    glideOf: (id) => glides[id],
  };
}
