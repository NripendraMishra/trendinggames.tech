// One night: look, the power goes, something has changed (or not), find it. Three mistakes and she is in the room.
// The rules only: no picture, no clicks.
export const CUTS = 9;
export const MISTAKES = 3;
const LOOK = 10; // seconds before the first cut
const RIGHT = 1.8; // seconds to enjoy a right answer
const WRONG = 3.4; // seconds to see what it was
const CAUGHT = 1.8; // seconds with her in the room and nothing happening
const GONE = 0.65; // seconds in the dark: where is she?
const SCREAM = 1.2; // seconds of her face
const BLACK = 0.8; // seconds to breathe. With the two before less than the dark of power.js, or the light would be back too early
const MINUTES_A_CUT = 36; // from 12 to 6

function shuffled(list, random) {
  const rest = [...list];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return rest;
}

/** hiding: how much oftener a change comes than one of the level below; at 1 all come equally often. */
function drawn(changes, hiding, random) {
  const turns = new Map(changes.map((change) => [change, -Math.log(random()) / hiding ** change.level]));
  return [...changes].sort((a, b) => turns.get(a) - turns.get(b));
}

/** What every cut brings: a change, or null when nothing changes. Never null at the first cut nor twice running. */
export function planNight(changes, hiding, random) {
  const empty = new Set();
  const howMany = random() < 0.5 ? 2 : 3;
  for (const at of shuffled(Array.from({ length: CUTS - 1 }, (_, i) => i + 1), random)) {
    if (empty.size < howMany && !empty.has(at - 1) && !empty.has(at + 1)) empty.add(at);
  }
  const mixed = drawn(changes, hiding, random);
  const used = mixed.slice(0, CUTS - empty.size).sort((a, b) => a.level - b.level); // it gets harder towards the morning
  const cuts = Array.from({ length: CUTS }, (_, at) => (empty.has(at) ? null : used.shift()));
  return { cuts, spare: mixed[CUTS - empty.size] };
}

/**
 * changes: [{ id, level, things: [names] }]. search: seconds to find one, hiding: see drawn. onDark(change or null, mistakes) is called as each dark begins: the moment to
 * change the room and to move her. Returns the night, with phase: look, cut, search, answer, won, or after the third mistake
 * caught, failing (the lamp), gone, scream, black, lost; missed: what had changed at each mistake, or null.
 */
export function createNight({ power, changes, search, hiding, onDark, random = Math.random }) {
  const plan = planNight(changes, hiding, random);
  let left = LOOK; // seconds of this phase
  let isRoomChanged = false; // in this dark
  const night = { phase: 'look', cut: 0, found: 0, missed: [], change: null, verdict: null, step, point, sayFine };
  Object.defineProperties(night, {
    mistakes: { get: () => night.missed.length },
    searchLeft: { get: () => (night.phase === 'search' ? left / search : 0) }, // 1 to 0
    screaming: { get: () => (night.phase === 'scream' ? SCREAM - left : 0) }, // seconds since she began
    minutes: { get: () => (night.phase === 'won' ? CUTS + 1 : night.cut) * MINUTES_A_CUT }, // since midnight
  });

  function enter(phase, seconds = Infinity) {
    night.phase = phase;
    left = seconds;
  }

  function cutPower() {
    enter('cut');
    isRoomChanged = false;
    power.cut();
  }

  function changeRoom() {
    isRoomChanged = true;
    night.change = null;
    if (night.mistakes < MISTAKES) {
      night.cut += 1;
      const planned = plan.cuts[night.cut - 1];
      const isSheThere = planned?.id === 'door' && night.mistakes === MISTAKES - 1; // she holds that door open already
      night.change = isSheThere ? plan.spare : planned;
    }
    onDark(night.change, night.mistakes);
  }

  function answer(verdict) {
    night.verdict = verdict;
    if (verdict === 'right') night.found += 1;
    else night.missed.push(night.change);
    enter('answer', verdict === 'right' ? RIGHT : WRONG);
  }

  /** name: of the thing pointed at. */
  function point(name) {
    if (night.phase === 'search') answer(night.change?.things.includes(name) ? 'right' : 'wrong');
  }

  function sayFine() {
    if (night.phase === 'search') answer(night.change ? 'missed' : 'right');
  }

  function step(dt) {
    power.step(dt);
    left -= dt;
    if (night.phase === 'cut') {
      if (!power.isBurning && !power.isDark) return;
      if (!isRoomChanged) changeRoom();
      if (!power.isBurning) return;
      if (night.mistakes < MISTAKES) enter('search', search);
      else enter('caught', CAUGHT);
    } else if (night.phase === 'failing') {
      if (power.isDark) enter('gone', GONE);
    } else if (left > 0) return;
    else if (night.phase === 'look') cutPower();
    else if (night.phase === 'search') answer('late');
    else if (night.phase === 'answer') {
      if (night.cut === CUTS && night.mistakes < MISTAKES) enter('won');
      else cutPower();
    } else if (night.phase === 'caught') {
      enter('failing');
      power.cut();
    } else if (night.phase === 'gone') enter('scream', SCREAM);
    else if (night.phase === 'scream') enter('black', BLACK);
    else if (night.phase === 'black') enter('lost');
  }

  return night;
}
