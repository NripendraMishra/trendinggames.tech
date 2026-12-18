// The gust in the tunnel: it tears the LAPATA posters off the walls and throws them onto the windscreen, where they stay
// long enough to be read. Plain logic, no Three.js or DOM.
// The course says where: gusts: [{ at (metres along), paper: 'news' if it is not the posters }]. What comes after it waits that many seconds from the same place.
export const GUST = { flies: 0.9, sticks: 4, tears: 0.7 }; // seconds in each state, in this order
const STATES = Object.keys(GUST);
const BEHIND_START = 12; // metres: those nearer than this to where a try starts are over, as with the animals

/** Returns { list, step(dt, carS), goTo(s) }. list: [{ at, state ('waiting', one of GUST, or 'gone'), age }]. step answers what happened: [{ name: the state, kind: 'gust' }]. */
export function createGusts(course = []) {
  const list = course.map((gust) => ({ ...gust }));

  function goTo(s) {
    for (const gust of list) Object.assign(gust, { state: gust.at < s + BEHIND_START ? 'gone' : 'waiting', age: 0 });
  }

  function step(dt, carS) {
    const events = [];
    for (const gust of list) {
      if (gust.state === 'gone' || (gust.state === 'waiting' && carS < gust.at)) continue;
      gust.age += dt;
      if (gust.state !== 'waiting' && gust.age <= GUST[gust.state]) continue;
      Object.assign(gust, { state: STATES[STATES.indexOf(gust.state) + 1] ?? 'gone', age: 0 });
      if (gust.state !== 'gone') events.push({ name: gust.state, kind: 'gust' });
    }
    return events;
  }

  goTo(0);
  return { list, step, goTo };
}
