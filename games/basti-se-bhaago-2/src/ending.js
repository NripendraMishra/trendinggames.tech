// Plays one of the two endings (what happens in them: plots.js) once the last level is won: what is on the screen, what is
// said and heard, how the car rolls, where Naina is. Plain logic, no Three.js or DOM: the pictures are in finale.js.
import { LANE } from './road.js';
import { createWayHome } from './way-home.js';
import { GIVES } from './plots.js';

const STOPS_IN = [3, 5.4]; // seconds, at least and at most: how the drive ends
const WALKS = 0.875; // metres a second: her WalkHome action's own pace
const JERKS = 3; // in which her feet come round
const PARTS = ['eyes', 'hair', 'face', 'dress']; // that she gets back
const NOBODY = { place: 'none', age: 0, flicker: 0, light: 1 };

const share = (age, { from, to }) => Math.min(1, Math.max(0, (age - from) / (to - from)));
const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const lastsOf = ({ shots }) => shots.reduce((sum, { lasts }) => sum + lasts, 0);

/**
 * road, car: the run's, once it is won: from here on this moves the car. home: the course's. plot: one of PLOTS.
 * Returns { view, step(dt), give(), skip(), isOver() }. give: the player gives her what the shot waits for. view: { isSecret, shot, age (seconds into it), lights (the headlights, 0 to 1), dawn (0 night, 1 morning),
 * isEngineOn, line (or null), shocks (the plot's, of the last step), gives (the thing that is in this shot, or null), isWaiting (for the player to give it), naina (see who) }.
 */
export function createEnding(road, car, home, plot) {
  const lasts = lastsOf(plot);
  const beginsAt = new Map(plot.shots.map(({ name }, i) => [name, lastsOf({ shots: plot.shots.slice(0, i) })]));
  const wayHome = createWayHome(road, home);
  const rolls = plot.rolls.map(({ to, shot, from, lasts: seconds }) => ({ to: home[to], at: shot ? beginsAt.get(shot) + from : 0, seconds }));
  let time = 0;
  let begun = null; // how the car was when it began to roll
  let roll = null;
  const given = new Set();
  const view = { isSecret: plot.isSecret, shot: plot.shots[0].name, age: 0, lights: 1, dawn: 0, isEngineOn: true, line: null, shocks: [], gives: null, isWaiting: false, naina: NOBODY };

  /** How far into this span it is, 0 to 1. The plot may have no such span. */
  const into = (span) => (span ? share(time - beginsAt.get(span.shot), span) : 0);

  function step(dt) {
    const before = time;
    time = Math.min(lasts, time + dt);
    const waitsFor = plot.shots.find(({ name, gives }) => gives && !given.has(gives) && time >= beginsAt.get(name) + GIVES.at);
    if (waitsFor) time = beginsAt.get(waitsFor.name) + GIVES.at;
    moveCar();
    const { name, gives = null } = plot.shots.findLast((shot) => time >= beginsAt.get(shot.name));
    const age = time - beginsAt.get(name);
    const lights = 1 - into(plot.lightsOut) + into(plot.lightsOn);
    Object.assign(view, {
      shot: name,
      age,
      lights,
      dawn: smooth(into(plot.dawn)) - smooth(into(plot.dusk)),
      isEngineOn: lights === 1,
      line: plot.lines.find((line) => line.shot === name && age >= line.from && age < line.to) ?? null,
      shocks: plot.shocks.filter(({ shot, at }) => beginsAt.get(shot) + at >= before && beginsAt.get(shot) + at < time),
      gives,
      isWaiting: !!waitsFor,
      naina: who(plot.naina[name], age),
    });
  }

  /** To the end, as if everything had been given: or it would wait there for the first thing. */
  function skip() {
    for (const { gives } of plot.shots) if (gives) given.add(gives);
    time = lasts;
  }

  function moveCar() {
    const now = rolls.findLast(({ at }) => time >= at);
    if (now !== roll) {
      roll = now;
      begun = { s: car.s, offset: car.offset, speed: Math.max(car.speed, 1), askew: wrap(car.heading - road.at(car.s).heading) };
      if (roll.at) begun.speed = 0; // from rest
      roll.seconds ??= Math.min(STOPS_IN[1], Math.max(STOPS_IN[0], (2 * (roll.to - begun.s)) / begun.speed));
    }
    rollOut(time - roll.at);
  }

  /** It comes to the stop little by little, straight and in its own lane, however it got here: a curve that begins at its speed and ends at rest. */
  function rollOut(age) {
    const way = roll.to - begun.s;
    const t = Math.min(1, age / roll.seconds);
    const s = begun.s + way * smooth(t) + begun.speed * roll.seconds * t * (1 - t) ** 2;
    const speed = (way * 6 * t * (1 - t)) / roll.seconds + begun.speed * (1 - t) * (1 - 3 * t);
    const offset = begun.offset + (LANE - begun.offset) * smooth(t);
    const at = road.at(s, offset);
    Object.assign(car, {
      s, offset, x: at.x, y: at.y, z: at.z,
      speed: Math.max(0, speed),
      heading: at.heading + begun.askew * (1 - smooth(t)),
      pitch: Math.atan(road.slopeAt(s)),
      roll: Math.atan(road.bankAt(s)),
      steer: car.steer * 0.94,
      bend: 0,
    });
  }

  /** The view naina.js takes. at: where she walks or stands, { x, y, z, heading }. back: of her eyes, hair, face and dress, 0 as a ghost's, 1 as they were alive. feet: 0 backwards, 1 the right way round. gone: 1 nothing is left of her. */
  function who(part, age) {
    if (!part) return NOBODY;
    const she = { ...NOBODY, place: part.place, age, back: Object.fromEntries(PARTS.map((what) => [what, into(plot.back[what])])), feet: turnOfFeet(), gone: 0 };
    if (part.left === undefined) return she;
    const start = wayHome.length - part.left;
    const at = wayHome.at(start + age * (part.pace ?? (part.place === 'walksHome' ? WALKS : 0)));
    she.at = at;
    if (part.place === 'receives') at.heading = Math.atan2(at.x - car.x, at.z - car.z); // her face to the driver
    if (part.place !== 'walksHome') return she;
    const stood = age - (wayHome.length - start) / WALKS;
    if (stood < 0) return she;
    at.heading += Math.PI * smooth(Math.min(1, stood / part.turns)); // back to the car
    return Object.assign(she, { place: 'farewell', age: stood, gone: share(age, part.gone) });
  }

  function turnOfFeet() {
    const t = into(plot.feet) * JERKS;
    const done = Math.min(JERKS - 1, Math.floor(t));
    return (done + smooth(Math.min(1, (t - done) * 2.5))) / JERKS; // a quick wrench, and a rest
  }

  return { view, step, give: () => view.isWaiting && given.add(view.gives), skip, isOver: () => time >= lasts };
}
