// A running match as one small message, and back again. The server packs, every page unpacks into its own copy.
// No network here. Cars go by seat; a page keeps its own car first, so it passes a fighterOf(seat) of its own.
import { ITEMS } from './items.js';

const ITEM_NAMES = Object.keys(ITEMS);
const PHASES = ['countdown', 'running', 'sudden', 'over'];
const PLACE = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'steer']; // to the millimetre: a page drives on from here
const MOTION = ['vx', 'vy', 'vz', 'turnRate', 'spin', 'driftTime', 'boostTime'];
const CLOCKS = ['healLeft', 'safeTime', 'shieldTime', 'paintTime', 'flipTime', 'peaceTime'];
const FLIGHT = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'bouncesLeft'];
const LEAST_TIME = 0.01; // seconds: a clock that still runs must not be rounded to "done"

const round = (value) => Math.round(value * 1000) / 1000;
const packNumbers = (from, keys) => keys.map((key) => round(from[key]));
const unpackNumbers = (to, keys, values) => keys.forEach((key, i) => { to[key] = values[i]; });
const packHold = (hold) => (hold ? [hold.by.id, round(hold.time)] : 0);
const unpackHold = (hold, fighterOf) => (hold ? { by: fighterOf(hold[0]), time: hold[1] } : null);

const packDash = (dash) => (dash ? [dash.by.id, round(dash.time), round(dash.yaw)] : 0);
const unpackDash = (dash, fighterOf) => (dash ? { by: fighterOf(dash[0]), time: dash[1], yaw: dash[2] } : null);

function packFighter(fighter, { throttle, steer, isDrifting }) {
  const { car, items, health, wreckTime, pull, flung, dash } = fighter;
  return [
    packNumbers(car, PLACE), packNumbers(car, MOTION), car.isGrounded ? 1 : 0, car.driftSide,
    items.map((item) => ITEM_NAMES.indexOf(item)), round(health), wreckTime > 0 ? Math.max(LEAST_TIME, round(wreckTime)) : 0,
    packNumbers(fighter, CLOCKS), packHold(pull), packHold(flung), packDash(dash), [round(throttle), round(steer), isDrifting ? 1 : 0],
  ];
}

/** Returns the controls its driver holds. */
function unpackFighter(fighter, row, fighterOf) {
  const [place, motion, isGrounded, driftSide, items, health, wreckTime, clocks, pull, flung, dash, [throttle, steer, isDrifting]] = row;
  unpackNumbers(fighter.car, PLACE, place);
  unpackNumbers(fighter.car, MOTION, motion);
  unpackNumbers(fighter, CLOCKS, clocks);
  Object.assign(fighter.car, { isGrounded: isGrounded === 1, driftSide });
  Object.assign(fighter, {
    items: items.map((index) => ITEM_NAMES[index] ?? null), health, wreckTime,
    pull: unpackHold(pull, fighterOf), flung: unpackHold(flung, fighterOf), dash: unpackDash(dash, fighterOf),
  });
  return { throttle, steer, isDrifting: isDrifting === 1 };
}

const packThrown = (thrown) =>
  [thrown.id, ITEM_NAMES.indexOf(thrown.item), thrown.owner.id, thrown.prey ? thrown.prey.id : -1, packNumbers(thrown, FLIGHT)];

function unpackThrown([id, item, owner, prey, flight], fighterOf) {
  const thrown = { id, item: ITEM_NAMES[item], owner: fighterOf(owner), prey: prey === -1 ? null : fighterOf(prey), isDone: false };
  unpackNumbers(thrown, FLIGHT, flight);
  return { ...thrown, before: { x: thrown.x, y: thrown.y, z: thrown.z } };
}

// What each event carries, in order; the kinds of fields are below. A phase is not sent: the page sees it change.
const SPOT = ['x', 'y', 'z'];
const EVENTS = {
  pickup: ['box', 'fighter'], use: ['item', 'fighter'], throw: ['item', 'fighter'], refuse: ['fighter'],
  hit: ['item', 'fighter', 'by'], block: ['fighter'], hurt: ['fighter', 'by', 'amount', 'from'],
  burst: ['item', ...SPOT], bounce: ['item', ...SPOT], gone: ['item', ...SPOT],
  bump: ['strength', 'fighters'], wreck: ['fighter', 'by', ...SPOT], crash: ['fighter', 'by', ...SPOT], return: ['fighter'],
  wrecked: ['fighter', 'by', 'isPoint'],
};
const EVENT_NAMES = Object.keys(EVENTS);

const packField = {
  fighter: ({ id }) => id,
  by: ({ id }) => id,
  fighters: (pair) => pair.map(({ id }) => id),
  item: (item) => ITEM_NAMES.indexOf(item),
  box: (box, world) => world.boxes.indexOf(box),
  from: ({ x, z }) => [round(x), round(z)],
  isPoint: (isPoint) => (isPoint ? 1 : 0),
};
const unpackField = {
  fighter: (seat, world, fighterOf) => fighterOf(seat),
  by: (seat, world, fighterOf) => fighterOf(seat),
  fighters: (pair, world, fighterOf) => pair.map(fighterOf),
  item: (index) => ITEM_NAMES[index],
  box: (index, world) => world.boxes[index],
  from: ([x, z]) => ({ x, z }),
  isPoint: (value) => value === 1,
};

const packEvent = (event, world) =>
  [EVENT_NAMES.indexOf(event.type), ...EVENTS[event.type].map((key) => (packField[key] ?? round)(event[key], world))];

/** What happened in the match's last step, for the next snapshot. */
export const packEvents = ({ world, events }) =>
  [...world.events, ...events].filter(({ type }) => type in EVENTS).map((event) => packEvent(event, world));

export function unpackEvents(rows, world, fighterOf) {
  return rows.map(([name, ...values]) => {
    const type = EVENT_NAMES[name];
    const event = { type };
    EVENTS[type].forEach((key, i) => { event[key] = unpackField[key] ? unpackField[key](values[i], world, fighterOf) : values[i]; });
    return event;
  });
}

/** controls: for each seat what its driver holds, so that a page can drive every car on for a moment. */
export function packMatch({ world, phase, time, winner, scores, wrecks }, controls) {
  return [
    PHASES.indexOf(phase), round(time), winner ? winner.id : -1, scores, wrecks,
    world.fighters.map((fighter, i) => packFighter(fighter, controls[i])),
    world.thrown.map(packThrown),
    world.boxes.flatMap(({ waits }, i) => (waits > 0 ? [[i, Math.max(LEAST_TIME, round(waits))]] : [])),
  ];
}

/** Makes the page's match the same as the server's. Returns the controls of each fighter, by its id on the page. */
export function unpackMatch(message, match, fighterOf) {
  const [phase, time, winner, scores, wrecks, fighters, thrown, boxes] = message;
  const { world } = match;
  Object.assign(match, { phase: PHASES[phase], time, winner: winner === -1 ? null : fighterOf(winner) });
  const controls = [];
  fighters.forEach((row, seat) => {
    const fighter = fighterOf(seat);
    match.scores[fighter.id] = scores[seat];
    match.wrecks[fighter.id] = wrecks[seat];
    controls[fighter.id] = unpackFighter(fighter, row, fighterOf);
  });
  world.thrown = thrown.map((row) => unpackThrown(row, fighterOf));
  for (const box of world.boxes) box.waits = 0;
  for (const [i, waits] of boxes) world.boxes[i].waits = waits;
  return controls;
}
