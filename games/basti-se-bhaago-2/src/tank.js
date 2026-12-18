// The petrol: how much is left, what a nearly empty tank does to the car, and the stop at the pump, where it can only
// stand and wait. Plain logic, no Three.js or DOM.
// The course says where: fuel: { start (share of the tank), pump (metres along), side, pace, spare, coughs: [metres along], gap, says }.
// It goes by the second, so one who dawdles does not get there; a crash spills some. It lasts for the way to the pump at
// 'pace' (m/s) and 'spare' seconds more, and a new try gets what is fair for its place.
// gap: metres behind the car where Naina goes on as it drives away.

export const USUAL = 0.22; // share of the tank in a level that is not about petrol
export const BAY = { before: 18, after: 1, beyond: -0.3 }; // metres round the pump, and past the road's edge: the car's middle in here, and it pulls up
const SPILL = 0.45; // seconds' worth of petrol for each m/s of a crash
const FILL = { lasts: 6.4, cranks: 1.7, to: 0.6 }; // seconds; share of the tank
const LOW = 0.08; // share of the tank below which the lamps go weak
const WEAK = { least: 0.4, onPump: 0.6 }; // share of their light
const COUGH = 0.72; // share of its speed the car keeps
const AGAIN = 110; // metres before the pump: where one who has missed it starts
const TOO_NEAR = 55; // metres before it: no try starts here, for one could not steer in any more

/**
 * Returns { step(dt, car, isOnMain), spill(knock), goTo(car), isHolding(), isRunning(), isDry(car), isFilled(), gauge(), light(), startFor(s), againFrom(car) }.
 * Sets car.fuel. isOnMain: on the road with the pump, not a wrong one. step answers what happened: [{ name, kind }].
 */
export function createTank(road, course) {
  let phase = 'going'; // 'rolls' to a stop, 'fills', 'cranks' the engine, and then 'going' again
  let age = 0; // seconds in it
  let isFilled = false;
  let from = 0; // metres along: the last step's
  let time = 0;
  let share = USUAL;

  const secondsFrom = (s) => Math.max(0, course.pump - s) / course.pace + course.spare;
  const perSecond = course ? course.start / secondsFrom(0) : 0;

  function goTo(car) {
    phase = 'going';
    from = car.s;
    isFilled = !!course && car.s > course.pump;
    share = car.fuel = !course ? USUAL : isFilled ? FILL.to : secondsFrom(Math.max(0, car.s)) * perSecond;
  }

  /** knock: how hard the car has hit something, in m/s. */
  function spill(knock) {
    if (course && !isFilled && phase === 'going') share = Math.max(0, share - knock * SPILL * perSecond);
  }

  function step(dt, car, isOnMain = true) {
    if (!course) return [];
    age += dt;
    time += dt;
    const [last, name] = [from, nextPhase(car, isOnMain)];
    from = car.s;
    if (name) {
      [phase, age] = [name === 'starts' ? 'going' : name, 0];
      if (name === 'starts') isFilled = true;
    }
    if (phase === 'going' && !isFilled) share = Math.max(0, share - perSecond * dt);
    if (phase === 'fills') share += ((FILL.to - share) * dt) / Math.max(dt, FILL.lasts - age);
    car.fuel = share;
    if (name) return [{ name, kind: 'engine' }];
    if (isFilled || !(course.coughs ?? []).some((at) => at > last && at <= car.s)) return [];
    car.speed *= COUGH;
    return [{ name: 'coughs', kind: 'engine' }];
  }

  /** What begins now, or null. */
  function nextPhase(car, isOnMain) {
    if (phase === 'going') return !isFilled && isOnMain && isInBay(car) ? 'rolls' : null;
    if (phase === 'rolls') return Math.abs(car.speed) < 0.05 ? 'fills' : null;
    if (phase === 'fills') return age > FILL.lasts ? 'cranks' : null;
    return age > FILL.cranks ? 'starts' : null;
  }

  const isInBay = ({ s, offset, speed }) =>
    speed > 0 && s > course.pump - BAY.before && s < course.pump + BAY.after && offset * course.side > road.halfWidthAt(s) + BAY.beyond;

  /** For the mission's bar, 0 to 1: of what the car set out with, and once it is filled, of what it got. */
  function gauge() {
    if (isFilled) return 1;
    const before = Math.min(1, share / course.start);
    if (phase === 'fills') return Math.max(before, age / FILL.lasts);
    return phase === 'cranks' ? 1 : before;
  }

  /** Of the headlights, 0 to 1. */
  function light() {
    if (phase !== 'going') return WEAK.onPump;
    if (share >= LOW) return 1;
    const dips = Math.sin(time * 2.1) + Math.sin(time * 5.3) > 1.1 ? 0.55 : 1; // slow enough to harm no one
    return (WEAK.least + (1 - WEAK.least) * (share / LOW)) * dips;
  }

  return {
    step, spill, goTo, gauge, light,
    isFilled: () => isFilled,
    isHolding: () => phase !== 'going',
    isRunning: () => phase === 'going' && share > 0,
    isDry: (car) => car.fuel <= 0,
    /** The place for a try that should begin at s. */
    startFor: (s) => (course && s > course.pump - TOO_NEAR && s <= course.pump ? course.pump - AGAIN : s),
    /** Where a new try must start for the pump to come again, or null. */
    againFrom: (car) => (course && !isFilled && car.s > course.pump - AGAIN / 2 ? course.pump - AGAIN : null),
  };
}
