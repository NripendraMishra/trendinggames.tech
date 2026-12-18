// All the roads of one level: the main one, and the wrong ones that leave it at its forks and end on a broken bridge.
// A wrong road is a whole road of its own that shares the main one's first part; only what comes after 'from' is built.
// The car is always on one of them. road and ground are whichever that is, so nobody else needs to know of the others.
// Plain logic, no Three.js.
import { createRoad } from './road.js';
import { createGround } from './ground.js';

const PARTS_BEFORE = 5; // metres before the fork where the two centre lines are still one: the bend eases in from there
const UNDECIDED = 70; // metres beyond that on which the car may still get from one road onto the other

/**
 * course.forks: [{ at (metres along: where a section ends), side (of the wrong road: -1 left, 1 right), way }]. way: what
 * a course has too, for the wrong road: its sections from the fork on, naina, lines, cues, hushes, breaksAt (metres after the fork).
 * Returns { list: [{ road, ground, course }] (the main one first), road, ground, current(), follow(place), takeMain() }.
 */
export function createWays(course) {
  const roads = [
    createRoad(course.sections),
    ...(course.forks ?? []).map(({ at, way }) => createRoad([...sectionsUpTo(course.sections, at), ...way.sections], { from: at - PARTS_BEFORE, breaksAt: at + way.breaksAt })),
  ];
  const [main, ...wrong] = roads;
  const grounds = [createGround(main, wrong), ...wrong.map((road) => createGround(road, [main]))];
  const courses = [course, ...(course.forks ?? []).map(({ way }) => way)];
  const list = roads.map((road, i) => ({ road, ground: grounds[i], course: courses[i] }));
  let current = 0;

  /** Where the roads part, the car is on the one whose middle is nearer. place: { x, z, s }. */
  function follow({ x, z, s }) {
    const isUndecided = (road) => s >= road.from && s < road.from + UNDECIDED;
    const other = current ? 0 : roads.findIndex((road, i) => i && isUndecided(road));
    if (other < 0 || (current && s >= roads[current].from + UNDECIDED)) return;
    if (current && s < roads[current].from) return takeMain();
    const distanceTo = (road) => Math.abs(road.locate(x, z, s).offset);
    if (distanceTo(roads[other]) < distanceTo(roads[current])) current = other;
  }

  function takeMain() {
    current = 0;
  }

  return { list, road: whichever(roads, () => current), ground: whichever(grounds, () => current), current: () => current, follow, takeMain };
}

/** One object that always answers for the thing it is now on. */
export function whichever(things, current) {
  const answers = Object.keys(things[0]).map((key) => [key, { get: () => things[current()][key] }]);
  return Object.defineProperties({}, Object.fromEntries(answers));
}

function sectionsUpTo(sections, at) {
  let end = 0;
  const count = sections.findIndex(({ length }) => (end += length) === at);
  if (count < 0) throw new Error(`No section ends at ${at} m, so the road cannot fork there`);
  return sections.slice(0, count + 1);
}
