// The fielding side as it is seen: waits, runs, picks up and throws, catches. What each one does comes from the rules
// (fielding.js); here it becomes movement.
import { MathUtils } from 'three';
import { placeOf } from './fielding.js';
import { BOWLER, KEEPER } from './fields.js';
import { facingTo, turnTowards } from './turning.js';

const { smoothstep, lerp } = MathUtils;
// seconds of the moves (art/fielding.py)
const RUN_PACE = 6; // metres a second at which the Run move is made
const PICKED = 0.35;
const CAUGHT = 0.4;
const TURNS_TO_THROW = 0.5;
const CATCHES = [['CatchLow', 0.5], ['Catch', 1.3], ['CatchHigh', 2.05]]; // and the height of the hands
const HAND = 'middle_02_r';
const STUMPS = { x: 0, z: 0 };

const catchFor = (height) => CATCHES.reduce((best, one) => (Math.abs(one[1] - height) < Math.abs(best[1] - height) ? one : best))[0];
/** A move laid over the others: from 0 to 1 while it comes in. */
const comesIn = (t, from, takes = 0.22) => smoothstep(t, from, from + takes);
const over = (layers, layer) => (layer.weight <= 0 ? layers : [...layers.map((under) => ({ ...under, weight: under.weight * (1 - layer.weight) })), layer]);

/** figures: the nine, the keeper, the bowler, in the order of fieldersFor. */
export function makeFielders(figures, bowler) {
  let isNew = true;

  /** What he does with his hands at second t of the play, over his standing or running. */
  function handle(layers, play, index, t) {
    const { take, drop, throws, by } = play;
    if (by === index) {
      const caughtAt = drop?.at ?? (take.isCatch ? take.at : null);
      if (caughtAt !== null) {
        const name = catchFor(take.isCatch && !drop ? take.place.y : 1.3);
        const second = CAUGHT + t - caughtAt;
        const isKept = play.kind === 'caught';
        layers = over(layers, { name, second: isKept ? second : Math.min(second, 0.75), weight: comesIn(t, caughtAt - CAUGHT) * (isKept ? 1 : 1 - comesIn(t, caughtAt + 0.6, 0.3)) });
        if (isKept || !drop) return layers;
      }
      const second = PICKED + t - take.at;
      return over(layers, { name: 'Pick', second: throws ? second : Math.min(second, TURNS_TO_THROW), weight: comesIn(t, take.at - PICKED) * (1 - comesIn(t, take.at + (throws ? 1.1 : 0.4), 0.4)) });
    }
    const receives = throws && index === (throws.to.z < 9 ? KEEPER : BOWLER);
    if (receives) return over(layers, { name: 'Catch', second: Math.min(0.8, CAUGHT + t - throws.lands), weight: comesIn(t, throws.lands - CAUGHT) });
    if (play.kind === 'caught') { // all are glad
      const from = take.at + 0.35 + (index % 4) * 0.12;
      return over(layers, { name: 'Catch', second: 0.75 + t - from, weight: comesIn(t, from, 0.35) });
    }
    return layers;
  }

  function show(index, { inPlay, since, clock, seconds, ball }) {
    const figure = figures[index];
    const { model } = figure;
    const man = inPlay.fielders[index];
    const { play, playsAt } = inPlay;
    const t = play ? since - playsAt : -1;
    let place = man;
    let run = 0;
    let done = 0;
    let facing = facingTo(man, STUMPS);
    if (play) {
      const errand = play.errands[index];
      place = placeOf(errand, t);
      done = Math.hypot(place.x - errand.from.x, place.z - errand.from.z);
      const left = Math.hypot(errand.to.x - place.x, errand.to.z - place.z);
      run = Math.min(smoothstep(place.speed, 0.3, 4), smoothstep(left, 0, 0.7));
      const isTaking = play.by === index;
      if (isTaking && t > play.take.at + (play.take.isCatch ? 0 : 0.15)) facing = play.throws ? facingTo(place, play.throws.to) : facingTo(place, STUMPS);
      else if (run > 0.3) facing = facingTo(errand.from, errand.to);
      else if (t > 0) facing = facingTo(place, play.throws && t > play.throws.at ? play.take.place : ball);
    }
    let layers = [{ name: 'Ready', second: clock + index * 1.7, isLoop: true, weight: 1 - run }, { name: 'Run', second: done / RUN_PACE, isLoop: true, weight: run }];
    if (play) layers = handle(layers, play, index, t);
    if (index === BOWLER) {
      const free = smoothstep(since, man.free, man.free + 0.4);
      const natural = bowler.showAt(since); // his follow-through, which moves him along by itself
      if (free === 0) return;
      layers = [{ ...bowler.layerAt(since), weight: 1 - free }, ...layers.map((layer) => ({ ...layer, weight: layer.weight * free }))];
      turnTowards(model, facing, seconds * free);
      figure.mix(layers);
      bowler.standAt({ x: lerp(natural.x, place.x, free), z: lerp(natural.z, place.z, free) });
      return;
    }
    if (isNew) model.rotation.y = facing;
    else turnTowards(model, facing, seconds, play?.by === index ? 13 : 8);
    model.position.set(place.x, 0, place.z);
    figure.mix(layers);
    model.updateMatrixWorld(true);
  }

  return {
    /** A new ball: everyone is back in his place at once. */
    reset() {
      isNew = true;
    },
    showAll(state) {
      figures.forEach((_, index) => show(index, state));
      isNew = false;
    },
    /** Between two balls: they stand in their places. */
    wait(fielders, clock) {
      figures.forEach((figure, index) => {
        if (index === BOWLER) return;
        const { x, z } = fielders[index];
        figure.model.position.set(x, 0, z);
        figure.model.rotation.y = facingTo(fielders[index], STUMPS);
        figure.mix([{ name: 'Ready', second: clock + index * 1.7, isLoop: true }]);
      });
    },
    /** The ball as the hands have it: `place` from the rules, or the hand of whoever holds it. */
    inHands(play, t, place) {
      if (!play?.take) return place;
      const { take, throws, by } = play;
      const share = Math.min(smoothstep(t, take.at - 0.12, take.at), throws ? 1 - smoothstep(t, throws.at, throws.at + 0.12) : 1);
      const received = throws ? smoothstep(t, throws.lands - 0.1, throws.lands) : 0;
      if (share > 0) return figures[by].placeOf(HAND).lerp(place, 1 - share);
      if (received > 0) return figures[throws.to.z < 9 ? KEEPER : BOWLER].placeOf(HAND).lerp(place, 1 - received);
      return place;
    },
  };
}
