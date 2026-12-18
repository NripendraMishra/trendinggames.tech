// Turns what happens in the run into a shock: sound, the red flash, marks on the glass, the driver's head thrown about.
// It also starts the sounds that lead up to a scare, at their places on the road (the course's cues).
// It only watches: where Naina is and what the animals did. The rules stay in haunting.js and animals.js.
// Camera study: the jolt is scaled to the shock, short and dying away.
const CLOSE = 5; // metres from the car's middle: right before the bonnet
const RED = { fadesIn: 0.55 }; // seconds to a third

// what happens as she comes to a place. red: 0 to 1. jolt: m/s of impact. leaves: the marks on the glass once she is gone
const ON_PLACE = {
  sideWindow: { sounds: [['thud', 0.8], ['scream-window']], red: 0.5, jolt: 7, leaves: 'sideHands' },
  glass: { sounds: [['smash'], ['scream-glass']], red: 0.75, jolt: 10, leaves: 'hands' },
  windscreen: { sounds: [['sting'], ['scream-caught']], red: 1, jolt: 9 },
  dark: { sounds: [['powerDown']], red: 0, jolt: 0 }, // the car has stopped for good. Then nothing, and then the windscreen
  ahead: { sounds: [['powerDown'], ['drawn-in-dark']], red: 0, jolt: 0 },
  backSeat: { sounds: [['breath-left']], red: 0, jolt: 0 },
  sideSeat: { sounds: [['sting']], red: 0.3, jolt: 4 },
  seatScream: { sounds: [['sting'], ['scream-window']], red: 0.5, jolt: 10 },
  beside: { sounds: [['whoosh'], ['giggle']], red: 0, jolt: 0 },
  rides: { sounds: [['breath-left']], red: 0, jolt: 0 }, // nothing more: she is simply there
  wheel: { sounds: [['sting'], ['scream-window']], red: 0.45, jolt: 7 },
  creeping: { sounds: [], red: 0, jolt: 0 }, // each step of it is a scare: see below
};
// the animals, the tunnel's lamps and gusts, the bridges, the engine and the town
const ON_EVENT = {
  'leaps kakar': { sounds: [['deerBark'], ['whoosh']], red: 0, jolt: 2 },
  'leaps boulder': { sounds: [['rumble']], red: 0, jolt: 1.5 },
  'hit boulder': { sounds: [['smash'], ['crack']], red: 0.8, jolt: 0, mark: 'crack' },
  'snaps brakes': { sounds: [['brakeSnaps'], ['powerDown']], red: 0.35, jolt: 8 },
  'gives pedal': { sounds: [['deadPedal']], red: 0, jolt: 0 },
  'ploughs gravel': { sounds: [['gravel']], red: 0, jolt: 2.6 },
  'scrapes side': { sounds: [['scrape']], red: 0, jolt: 2 },
  'attack dogs': { sounds: [['dogs']], red: 0, jolt: 0 },
  'attack bats': { sounds: [['bats']], red: 0, jolt: 0 },
  'hit kakar': { sounds: [['smash'], ['yelp']], red: 0.9, jolt: 0, mark: 'blood' }, // the run itself jolts the driver
  'hit dogs': { sounds: [['smash'], ['yelp']], red: 0.9, jolt: 0, mark: 'blood' },
  'dies bulb': { sounds: [['bulbDies']], red: 0, jolt: 0 },
  'wakes wreck': { sounds: [['horn'], ['sting']], red: 0.35, jolt: 5 },
  'flies gust': { sounds: [['gust']], red: 0, jolt: 2 },
  'sticks gust': { sounds: [['paperSlap'], ['paperFlaps']], red: 0, jolt: 5 },
  'tears gust': { sounds: [['paperTear'], ['whoosh']], red: 0, jolt: 2 },
  'falls step': { sounds: [['wetStep']], red: 0, jolt: 0 },
  'creaks bridge': { sounds: [['creak']], red: 0, jolt: 1.2 },
  'breaks bridge': { sounds: [['collapse'], ['scream-glass']], red: 0.5, jolt: 9 },
  'attack swarm': { sounds: [['swarm']], red: 0, jolt: 3 },
  'hit swarm': { sounds: [['thud']], red: 0.35, jolt: 6, mark: 'dirt' },
  'leaves swarm': { sounds: [['stillness']], red: 0, jolt: 0 }, // before her scream
  'rattles shutter': { sounds: [['rattle']], red: 0, jolt: 1.5 },
  'lights hotel': { sounds: [['bulbDies']], red: 0, jolt: 0 },
  'fills hotel': { sounds: [['sting'], ['giggle']], red: 0.35, jolt: 5 },
  'leaves hotel': { sounds: [['powerDown']], red: 0, jolt: 0 },
  'coughs engine': { sounds: [['cough']], red: 0, jolt: 2.5 },
  'fills engine': { sounds: [['pumpRuns']], red: 0, jolt: 0 },
  'cranks engine': { sounds: [['cranks']], red: 0, jolt: 0 },
  'starts engine': { sounds: [['engineStarts']], red: 0, jolt: 2 },
  'chimes keepsake': { sounds: [['payal']], red: 0, jolt: 0 }, // one of her things lies near
  'takes keepsake': { sounds: [['found']], red: 0, jolt: 0 },
  'hit bats': { sounds: [['thud']], red: 0.25, jolt: 4, mark: 'dirt' },
};

/** redScreen: an element over the picture. jolt(impact): the driver's head. Returns { update(run, dt, cues), strike({ sounds, red, jolt, mark }), reset() }. */
export function createScares({ sound, glass, redScreen, jolt }) {
  let place = 'none';
  let flicker = 0;
  let wasDark = false;
  let red = 0;
  let heardTo = null; // metres along the road: cues up to here have been started

  function reset() {
    place = 'none'; // what she was doing before must not be heard as over now
    red = 0;
    heardTo = null;
    sound.stopRecordings();
    glass.clear();
  }

  function shock({ sounds, red: redness, jolt: impact, mark }, from = 0) {
    for (const [name, pan = from] of sounds) sound.play(name, pan);
    red = Math.max(red, redness);
    if (impact) jolt(impact);
    if (mark) glass.mark(mark);
  }

  function startCues(cues, s) {
    heardTo ??= s;
    for (const { at, name, pan } of cues) if (at > heardTo && at <= s) sound.play(name, pan);
    heardTo = Math.max(heardTo, s);
  }

  /** cues: [{ at (metres along), name, pan (-1 left to 1 right) }], the course's. */
  function update({ naina, events, car }, dt, cues = []) {
    startCues(cues, car.s);
    const isNew = naina.place !== place;
    if (isNew && ON_PLACE[place]?.leaves) glass.mark(ON_PLACE[place].leaves);
    if (isNew && ON_PLACE[naina.place]) shock(ON_PLACE[naina.place]);
    if (isNew && place === 'standing' && naina.place === 'glass') { // the car ran into her
      sound.play('crack');
      glass.mark('crack');
    }
    if (isNew && naina.place === 'none' && place !== 'none') {
      sound.play('whoosh');
      if (place === 'standing') sound.play('laugh-far'); // and somewhere out there she finds it funny
    }
    if (!isNew && naina.flicker > flicker) { // the lights, and nothing else: which one is the real one?
      sound.play('powerDown');
      sound.play('thud');
    }
    if (naina.place === 'ahead' && wasDark && naina.light > 0) { // there she is, and nearer
      sound.play('powerUp');
      if (naina.age < 1.2) sound.play('scream-ahead');
      sound.play('thud');
      jolt(naina.age < 1.2 ? 7 : 3);
    }
    if (naina.place === 'creeping' && wasDark && naina.light > 0) { // at the pump: she has come a little nearer
      const isClose = naina.s - car.s < CLOSE;
      sound.play('powerUp');
      sound.play('thud');
      if (isClose) sound.play('sting');
      jolt(isClose ? 6 : 2);
    }
    for (const { name, kind, pan } of events) if (ON_EVENT[`${name} ${kind}`]) shock(ON_EVENT[`${name} ${kind}`], pan);
    ({ place, flicker } = naina);
    wasDark = naina.light === 0;

    red *= Math.exp(-dt / RED.fadesIn);
    redScreen.style.opacity = red < 0.01 ? 0 : red.toFixed(3);
    redScreen.hidden = red < 0.01;
    glass.update(dt);
  }
  return { update, strike: shock, reset };
}
