// Naina: where she is right now and what she does there. Plain logic, no Three.js or DOM.
// She is in one place at a time: standing by the road ahead, running after the car, on a seat in it, or at the
// driver's face when she has caught it. Behind the car she is kept as a distance along the road (s), so whatever slows
// the car brings her closer: braking, a crash, reversing.
// Her visits come from the course, in order: { kind, at (metres along), offset (a 'stand' only), side and beyond (a 'beside' only), vanishes, waits, gap }.
//   stand    - she stands on the road ahead and runs after the car once it is past. Hit her, and she is on the windscreen
//   backSeat - she sits behind the driver, seen in the mirror, until the driver looks round: nobody is there
//   sideSeat - she sits next to the driver
//   seatScream - she flies at the driver from that seat, screaming
//   sideWindow - she slaps both hands on the driver's window
//   ahead    - the lights die; when they come back she is right in front of the bonnet, and nearer with each flicker
//   glass    - she slams onto the windscreen
//   rides    - she sits there for a long while, looking at the road; then she turns her head. says: { speaker, text }, what she says then
//   wheel    - she grabs the steering wheel from that seat and drags it to the given side
//   beside   - she runs through the trees next to the car, on the given side (-1 left, 1 right), then is gone
//   (creeping - at the petrol pump: the run calls creep(). With each flicker she stands nearer before the bonnet)
//   (dark     - the car has stopped for good: the run calls comeOutOfDark(). The lights die, nothing is heard, and then she is on the windscreen)
//   fake     - the headlights flicker and nothing else happens
// vanishes (any of them): she is not after the car yet: the lights flicker and she is gone, until a later visit.
// waits (any but a 'stand'): seconds after the car has come to 'at'.
// gap: metres behind the car where she goes on afterwards, if not the usual. beyond: metres past the road's edge, the same;
// trunks stand at 2.5 to 3.6 (dressing.js).

export const HAUNTING = {
  catchGap: 3.2, // metres from the car's middle: one metre behind its bumper
  mostGap: 55, // metres: she never falls further behind, so she stays in the mirror and a lead is never safe
  runsFrom: 32, // metres the car is past her when she starts to run: time to see her turn her head in the mirror
  patience: 4, // seconds: a car that dawdles just past her is not given that
  comesIntoView: 55, // metres ahead of the car where she appears
  noShow: 20, // seconds a car may wait in front of her before she is behind it instead
  gapAfterSeat: 42,
  gapAfterHit: 34, // she is on the glass only for a moment, and the car has lost no speed
  gapAtRetry: 45,
  lasts: { backSeat: 6, sideSeat: 2.8, seatScream: 2.2, windscreen: 1.6, dark: 1.15, beside: 6.5, rides: 8, wheel: 1.7, sideWindow: 1.5, ahead: 3, glass: 1.2 }, // seconds
  // 'ahead': seconds in which the headlights are out, [from, to]. The first is the long one: one's breath stops
  blackouts: [[0, 0.95], [1.6, 1.74], [2.25, 2.39]],
  // at the pump: [seconds after the car has pulled in, metres ahead of its middle]: where she stands from then on
  creeps: { steps: [[0, 70], [2.6, 27], [4, 17.5], [5.4, 11], [6.7, 6.8], [7.9, 4.1], [8.9, 1.45]], dark: 0.3, comesFrom: -0.6 }, // dark: seconds before each; comesFrom: her offset when she is far off
  goesDark: [[0, 0.08], [0.3, Infinity]], // seconds after the car has stopped for good in which the headlights are out
  weakLight: 0.07, // share of their strength in between
  // beside the car: metres beyond the road's edge; metres ahead of the car, where the windscreen shows her (the driver sits on the right, so on that side it is further); she comes up
  // from behind (from) and swings to and fro by 'sway'
  beside: { beyond: 5, from: -4, ahead: { [-1]: 12, 1: 17 }, sway: 2.5, catchesUp: 1.1, leastSpeed: 3 }, // catchesUp: seconds; leastSpeed: m/s of the car
  rest: 5, // seconds of quiet after a visit
  flicker: 0.5, // seconds
  gentleBend: 1 / 25, // 1/m: no seat scares or flickers in or just before anything sharper: that would be unfair
  looksAhead: 35, // metres checked for that
  hit: { aside: 1.25, ahead: 2.3, behind: 2 }, // metres from the car's middle that touch her
  reverseGrace: 1.5, // seconds after reversing in which she cannot take the car, as in the first game
  sidestep: 2, // m/s: how fast she lines up with the car
};
// places on or in the car: she keeps up with it, and is gone after a time
const ON_THE_CAR = ['backSeat', 'sideSeat', 'seatScream', 'rides', 'wheel', 'sideWindow', 'ahead', 'glass'];

/** course.naina: { speed (m/s), visits }. Returns { view, step(dt, car, isLookingBack), goTo(s, gap), creep(car), endCreep(gap), comeOutOfDark() }. */
export function createHaunting(road, { speed, visits }) {
  // what the pictures need. place: 'none', 'standing', 'chasing', 'beside', 'creeping', 'backSeat', 'sideSeat', 'dark' (she is nowhere, yet) or 'windscreen'; age: seconds
  // there; flicker: seconds the headlights still flicker; light: how strong they are, 0 to 1; pull: the side she drags the wheel to, or 0; says: her words, or null
  const view = { place: 'none', s: 0, offset: 0, age: 0, flicker: 0, light: 1, pull: 0, says: null };
  let next = 0; // the visit to come
  let gapAfter = 0; // metres behind the car where she goes on from a seat
  let waitedFor = 0; // seconds since the car came to the visit to come
  let restLeft = 0;
  let graceLeft = 0;
  let passedFor = 0; // seconds since the car went past her
  let isPitchDark = false; // the lights have gone out for good
  let vanishes = false; // after this visit she is not behind the car, but gone

  function goTo(carS, gap = HAUNTING.gapAtRetry) {
    next = visits.findIndex((visit) => visit.at > carS + HAUNTING.runsFrom);
    if (next < 0) next = visits.length;
    Object.assign(view, { place: 'none', age: 0, flicker: 0, light: 1, pull: 0, says: null });
    restLeft = graceLeft = waitedFor = 0;
    isPitchDark = false;
    if (next === 0 && visits[0].kind === 'stand') stand(visits[next++]); // she is there from the start, seen from afar
    else if (visits.slice(0, next).some((visit) => visit.kind !== 'fake' && !visit.vanishes)) chase(carS - gap, 0);
  }

  function step(dt, car, isLookingBack) {
    view.age += dt;
    view.flicker = Math.max(0, view.flicker - dt);
    restLeft = Math.max(0, restLeft - dt);
    graceLeft = car.speed < 0 ? HAUNTING.reverseGrace : Math.max(0, graceLeft - dt);
    if (view.place === 'standing') stepStanding(dt, car);
    else if (view.place === 'chasing') stepChase(dt, car);
    else if (ON_THE_CAR.includes(view.place)) stepOnCar(car, isLookingBack);
    else if (view.place === 'beside') stepBeside(car);
    else if (view.place === 'creeping') stepCreeping(car);
    else if (view.place === 'dark') stepDark();
    else if (view.place === 'none') startVisit(dt, car);
    if (isPitchDark) view.light = lightGoingOut();
    else view.light = view.place === 'ahead' ? lightBeforeHer(view.age) : view.place === 'creeping' ? lightAtPump(view.age) : 1;
  }

  function creep(car) {
    next = visits.findIndex((visit) => visit.at > car.s + HAUNTING.creeps.steps.at(-1)[1]);
    if (next < 0) next = visits.length;
    view.flicker = 0;
    moveTo('creeping');
    stepCreeping(car);
  }

  /** gap: metres behind the car where she goes on afterwards. */
  function endCreep(gap = HAUNTING.gapAfterSeat) {
    vanishes = false;
    getOnCar('sideWindow', gap);
  }

  function comeOutOfDark() {
    view.flicker = 0;
    isPitchDark = true;
    moveTo('dark');
  }

  function stepDark() {
    if (view.age > HAUNTING.lasts.dark) moveTo('windscreen');
  }

  const lightGoingOut = () => (view.place === 'dark' && !HAUNTING.goesDark.some(([from, to]) => view.age >= from && view.age < to) ? 1 : 0);

  function stepCreeping(car) {
    const { steps, comesFrom } = HAUNTING.creeps;
    const [, ahead] = steps.findLast(([from]) => view.age >= from);
    view.s = car.s + ahead;
    view.offset = car.offset + (comesFrom - car.offset) * Math.min(1, ahead / steps[1][1]);
  }

  const lightAtPump = (age) => (HAUNTING.creeps.steps.some(([from]) => age >= from - HAUNTING.creeps.dark && age < from) ? 0 : 1);

  const lightBeforeHer = (age) => (HAUNTING.blackouts.some(([from, to]) => age >= from && age < to) ? 0 : HAUNTING.weakLight);

  function stepStanding(dt, car) {
    const past = car.s - view.s;
    if (isTouching(car, past)) {
      vanishes = false;
      return getOnCar('glass', HAUNTING.gapAfterHit);
    }
    passedFor = past > 0 ? passedFor + dt : 0;
    if (past >= HAUNTING.runsFrom || passedFor > HAUNTING.patience) {
      if (vanishes) vanish();
      else chase(view.s, view.offset);
    }
    else if (next > 1 && past < 0 && view.age > HAUNTING.noShow) vanishBehind(car, HAUNTING.gapAfterSeat);
  }

  function stepChase(dt, car) {
    view.s = Math.max(view.s + speed * dt, car.s - HAUNTING.mostGap);
    view.offset += Math.max(-1, Math.min(1, car.offset - view.offset)) * HAUNTING.sidestep * dt;
    if (car.s - view.s <= HAUNTING.catchGap) {
      view.s = car.s - HAUNTING.catchGap; // right behind the car, never in it
      if (graceLeft === 0) return moveTo('windscreen');
    }
    startVisit(dt, car);
  }

  function stepBeside(car) {
    const { from, sway, catchesUp, leastSpeed } = HAUNTING.beside;
    const ahead = HAUNTING.beside.ahead[Math.sign(view.offset)];
    if (view.age > HAUNTING.lasts.beside || car.speed < leastSpeed) return vanishBehind(car, HAUNTING.gapAfterSeat);
    view.s = car.s + ahead + (from - ahead) * Math.exp(-view.age / catchesUp) + Math.sin(view.age * 1.7) * sway;
  }

  function stepOnCar(car, isLookingBack) {
    const isFound = view.place === 'backSeat' && isLookingBack;
    if (!isFound && view.age <= HAUNTING.lasts[view.place]) return;
    if (vanishes) vanish();
    else vanishBehind(car, gapAfter);
  }

  function startVisit(dt, car) {
    const visit = visits[next];
    if (!visit) return;
    if (visit.kind === 'stand') {
      if (car.s < visit.at - HAUNTING.comesIntoView) return;
      next++;
      // an earlier visit took too long and the car is nearly there: she would pop up in front of it
      if (car.s < visit.at - HAUNTING.runsFrom) stand(visit);
      return;
    }
    waitedFor = car.s < visit.at ? 0 : waitedFor + dt;
    if (car.s < visit.at || waitedFor < (visit.waits ?? 0) || restLeft > 0 || !isCalmRoad(car.s)) return;
    next++;
    waitedFor = 0;
    if (visit.kind === 'fake') {
      view.flicker = HAUNTING.flicker;
      restLeft = HAUNTING.rest;
    } else if (visit.kind === 'beside') {
      moveTo('beside', car.s + HAUNTING.beside.from, visit.side * (road.halfWidthAt(car.s) + (visit.beyond ?? HAUNTING.beside.beyond)));
    } else {
      vanishes = !!visit.vanishes;
      const gap = visit.gap ?? Math.max(HAUNTING.gapAfterSeat, car.s - view.s);
      getOnCar(visit.kind, gap);
      if (visit.kind === 'wheel') view.pull = visit.side;
      if (visit.says) view.says = visit.says;
    }
  }

  function stand(visit) {
    if (visit !== visits[0]) view.flicker = HAUNTING.flicker; // it hides her coming out of nothing
    moveTo('standing', visit.at, visit.offset);
    passedFor = 0;
    vanishes = !!visit.vanishes;
  }

  function vanish() {
    view.flicker = HAUNTING.flicker;
    moveTo('none');
  }

  function getOnCar(place, gap) {
    gapAfter = gap;
    if (place !== 'ahead') view.flicker = HAUNTING.flicker; // that one has its own darkness
    moveTo(place);
  }

  const chase = (s, offset) => moveTo('chasing', s, offset);

  function vanishBehind(car, gap) {
    restLeft = HAUNTING.rest;
    chase(car.s - gap, car.offset);
  }

  function moveTo(place, s = view.s, offset = view.offset) {
    Object.assign(view, { place, s, offset, age: 0, pull: 0, says: null });
  }

  const isTouching = (car, past) =>
    Math.abs(car.offset - view.offset) < HAUNTING.hit.aside && past > -HAUNTING.hit.ahead && past < HAUNTING.hit.behind;

  function isCalmRoad(s) {
    for (let ahead = 0; ahead <= HAUNTING.looksAhead; ahead += 5) if (Math.abs(road.curvatureAt(s + ahead)) > HAUNTING.gentleBend) return false;
    return true;
  }

  goTo(0);
  return { view, step, goTo, creep, endCreep, comeOutOfDark };
}
