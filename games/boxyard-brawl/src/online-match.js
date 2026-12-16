// The page's copy of an online match. The player's car answers the keys at once; the server's word arrives a moment
// later, is put in place, and everything since then is driven again on top of it. So the whole yard is always shown
// at the moment the player's keys will count, and what still differs is glided away. No screen and no socket here.
import { isFighting, restartMatch } from './match.js';
import { replaceCar } from './fighter.js';
import { isActive, packInput, roundInput, SEATS } from './protocol.js';
import { unpackEvents, unpackMatch } from './snapshot.js';
import { predictStep } from './predict.js';

const SEND_EVERY = 2; // steps
const LONGEST_GUESS = 45; // steps driven ahead of the server: on a worse line the car has to wait for it
const GLIDE = { rate: 9, keys: ['x', 'y', 'z', 'yaw', 'pitch', 'roll'], jump: 5 }; // per second; metres: past that it just stands there
const MOST_EVENTS = 60; // kept while the page is hidden: nobody wants to hear a whole minute at once
const PHASE_ORDER = ['countdown', 'running', 'sudden', 'over'];

const noGlide = () => Object.fromEntries(GLIDE.keys.map((key) => [key, 0]));

/** match: the page's own, its player is fighter 0. send(message): to the server. */
export function createOnlineMatch(match, send) {
  const { world } = match;
  const { fighters } = world;
  const [player] = fighters;
  let you = 0; // the player's seat
  let lastNumber = 0; // of the inputs
  let unanswered = []; // inputs the server has not used yet
  let unsent = [];
  let news = null; // the server's latest word
  let events = []; // rows from the server, not shown yet
  let held = []; // what each driver holds, as far as known
  let shownPhase = 'countdown';
  let isStoodIn = false; // does a bot drive for the player?
  let glides = fighters.map(noGlide);

  const fighterOf = (seat) => fighters[(seat - you + SEATS) % SEATS];
  /** The player's input counts, unless a bot drives and the player does nothing. */
  const controlsWith = (input) => held.map((controls, i) => (i === player.id && (!isStoodIn || isActive(input)) ? input : controls));

  function glideFrom({ id, car }, before) {
    const glide = glides[id];
    for (const key of GLIDE.keys) glide[key] += before[key] - car[key];
    glide.yaw = Math.atan2(Math.sin(glide.yaw), Math.cos(glide.yaw));
    const hasJumped = Math.hypot(glide.x, glide.y, glide.z) > GLIDE.jump;
    if (hasJumped) glides[id] = noGlide();
    return hasJumped;
  }

  return {
    /** A new match; seat is the player's. */
    start(seat) {
      you = seat;
      restartMatch(match);
      for (let i = 0; i < SEATS; i++) {
        replaceCar(fighterOf(i), world.starts[i]);
        fighterOf(i).safeTime = 0;
      }
      [lastNumber, unanswered, unsent, news, events, held, shownPhase] = [0, [], [], null, [], fighters.map(() => null), 'countdown'];
      glides = fighters.map(noGlide);
      isStoodIn = false;
    },

    /** On a new line in the same match: what the old one swallowed is never answered. */
    resume() {
      [unanswered, unsent] = [[], []];
    },

    isStoodIn: () => isStoodIn,

    /** ['s', answered, match, events, isStoodIn] from the server. */
    receive([, answered, state, rows, stoodIn]) {
      news = { answered, state, isStoodIn: stoodIn === 1 };
      events = [...events, ...rows].slice(-MOST_EVENTS);
    },

    /** Before a step: puts the server's word in place. Returns the fighters that suddenly stand somewhere else. */
    catchUp(dt) {
      if (!news) return [];
      const before = fighters.map(({ car }) => ({ ...car }));
      held = unpackMatch(news.state, match, fighterOf);
      unanswered = unanswered.filter(({ number }) => number > news.answered);
      ({ isStoodIn } = news);
      news = null;
      for (const input of unanswered) predictStep(match, controlsWith(input), dt);
      return fighters.filter((fighter) => glideFrom(fighter, before[fighter.id]));
    },

    /** One step with the player's controls, as for stepWorld, plus { isResetting }. Leaves the events in the match. */
    step(controls, dt) {
      if (match.phase !== 'over' && unanswered.length < LONGEST_GUESS) {
        const input = { ...roundInput(controls), number: ++lastNumber };
        unanswered.push(input);
        unsent.push(input);
        if (unsent.length >= SEND_EVERY) {
          send(['drive', unsent[0].number, ...unsent.map(packInput)]);
          unsent = [];
        }
        predictStep(match, controlsWith(input), dt);
      } else if (!isFighting(match)) {
        predictStep(match, [], dt);
      }
      const shown = unpackEvents(events, world, fighterOf);
      events = [];
      world.events = shown.filter(({ type }) => type !== 'wrecked');
      match.events = shown.filter(({ type }) => type === 'wrecked');
      if (PHASE_ORDER.indexOf(match.phase) <= PHASE_ORDER.indexOf(shownPhase)) return; // a guess may be taken back; GO! is said once
      shownPhase = match.phase;
      match.events.push({ type: 'phase', phase: match.phase });
    },

    /** For each drawing. */
    fadeGlides(dt) {
      const kept = Math.exp(-GLIDE.rate * dt);
      for (const glide of glides) for (const key of GLIDE.keys) glide[key] *= kept;
    },
    /** What to add to a car's place on the screen. */
    glideOf: ({ id }) => glides[id],
  };
}
