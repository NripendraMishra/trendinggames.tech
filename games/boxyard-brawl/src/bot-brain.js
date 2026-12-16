// Where a bot wants to go and whom it is after. Each plan below is tried in turn; the first that makes sense wins.
// It knows only what its eyes have seen (bot-eyes.js).
import { isWrecked } from './fighter.js';
import { isHelpless } from './helpless.js';
import { isThrown } from './items.js';
import { returnTime } from './world.js';
import { canSeeSpot, look } from './bot-eyes.js';
import { createDriver, driveTo } from './bot-driver.js';
import { useItems } from './bot-hands.js';

const THINK_EVERY = 0.2; // seconds
const NO_KIT_ABOVE = 70; // health: a healthier bot leaves the kits alone
const RAM = { reach: 22, health: 40, moodFor: 4 }; // metres, health, seconds
const COVER = { tries: 26, reach: 38 }; // spots, metres
const CROWD = 5; // metres further a car seems for each bot already after it: no ganging up
const DETOUR = 18; // metres an armed bot goes for a second item; past that it looks for a fight
const KIT_TRIP = 38; // metres a hurt bot goes for a kit; further off it would rather fight on
const NOT_A_WEAPON = 1.8; // times further such a box seems
const BUSY = 32; // metres from the yard's middle: where the others are likely to be
const EMPTY_SEEN = 0.6; // share of its waiting time a box found empty still has to go, at a guess
const WEAK_FIRST = 0.3; // metres nearer a car seems for each health it has lost
const ON_BOX = 1; // metres: wait here for a box that will be full in a moment
const IDLE = { throttle: 0, steer: 0, isDrifting: false };

const distanceTo = (car, spot) => Math.hypot(spot.x - car.x, spot.z - car.z);

const freshMind = () => ({
  driver: createDriver(),
  target: null, // the fighter it is after
  plan: { kind: 'wander', goal: null },
  throwsIn: 0,
  hidesFor: 0,
});

/** trait, skill: see bot-traits.js. random: () => 0..1. */
export function createBot(fighter, trait, skill, nav, random) {
  return {
    fighter, trait, skill, nav, random,
    ...freshMind(),
    sightings: new Map(),
    emptyFor: new Map(), // box → seconds it is thought to stay empty
    thinksIn: random() * THINK_EVERY, // so that they don't all think in the same step
    side: random() < 0.5 ? 1 : -1, // the way round it circles a target
    isRamming: false, // its mood, rolled again every few seconds
    moodFor: 0,
  };
}

/** For a new car or a new match. */
export function clearMind(bot) {
  Object.assign(bot, freshMind());
  bot.sightings.clear();
  bot.emptyFor.clear();
}

function chooseTarget(bot, bots) {
  const { car } = bot.fighter;
  const farness = ([other, seen]) => {
    const hunters = bots.filter((each) => each !== bot && each.target === other).length;
    return distanceTo(car, seen) + hunters * CROWD + other.health * WEAK_FIRST + (seen.isVisible ? 0 : 12) - (other === bot.target ? 6 : 0);
  };
  const [best] = [...bot.sightings].sort((a, b) => farness(a) - farness(b));
  return best ? best[0] : null;
}

/** Remembers which boxes it saw empty, for as long as a box takes to come back. */
function noteEmptyBoxes({ emptyFor, fighter }, world) {
  for (const box of world.boxes) {
    const left = (emptyFor.get(box) ?? 0) - THINK_EVERY;
    if (left > 0) emptyFor.set(box, left);
    else emptyFor.delete(box);
    if (box.waits === 0 || emptyFor.has(box) || !canSeeSpot(world.arena, fighter.car, box)) continue;
    emptyFor.set(box, returnTime(box.item) * EMPTY_SEEN);
  }
}

/** Metres to a box, less for what this bot likes or is already heading for. */
function boxFarness({ fighter: { car }, trait, plan }, box) {
  return distanceTo(car, box) * (isThrown(box.item) ? 1 : NOT_A_WEAPON) / (trait.likes[box.item] ?? 1) - (box === plan.box ? 5 : 0);
}

function nearestBox(bot, world, isWanted) {
  const farness = (box) => boxFarness(bot, box);
  return world.boxes
    .filter((box) => box.y === 0 && isWanted(box.item) && !bot.emptyFor.has(box)) // roof boxes are for daring players
    .sort((a, b) => farness(a) - farness(b))[0];
}

const randomSpot = ({ nav, random }) => nav.freeSpots[Math.floor(random() * nav.freeSpots.length)];

/** A near spot that no car it knows of can see. */
function findCover(bot, world) {
  const { car } = bot.fighter;
  const enemies = [...bot.sightings.values()];
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < COVER.tries; i++) {
    const spot = randomSpot(bot);
    const distance = distanceTo(car, spot);
    if (distance > COVER.reach) continue;
    const seenBy = enemies.filter((enemy) => canSeeSpot(world.arena, spot, enemy)).length;
    const nearest = Math.min(40, ...enemies.map((enemy) => distanceTo(enemy, spot)));
    const score = nearest - distance * 0.6 - seenBy * 30;
    if (score <= bestScore) continue;
    bestScore = score;
    best = spot;
  }
  return best ?? randomSpot(bot);
}

const isAtGoal = ({ plan, fighter }) => !plan.goal || distanceTo(fighter.car, plan.goal) < 3;

function coverPlan(bot, world) {
  const isFoundOut = isAtGoal(bot) && [...bot.sightings.values()].some((seen) => seen.isVisible);
  return bot.plan.kind === 'cover' && !isFoundOut ? bot.plan : { kind: 'cover', goal: findCover(bot, world) };
}

function healPlan(bot, world) {
  const { fighter, trait } = bot;
  if (fighter.healLeft > 0) return coverPlan(bot, world);
  if (fighter.health >= trait.healsBelow) return null;
  if (fighter.items.includes('repair')) return coverPlan(bot, world);
  if (fighter.items.every(Boolean)) return null; // no room for a kit: first use something up
  const box = nearestBox(bot, world, (item) => item === 'repair');
  return box && boxFarness(bot, box) < KIT_TRIP ? { kind: 'kit', goal: box, box } : null;
}

/** Round the target at the distance this bot likes, or to where it was last seen. */
function fightPlan(bot) {
  const { fighter, target, trait } = bot;
  if (!target || !fighter.items.some(isThrown)) return null;
  const seen = bot.sightings.get(target);
  const distance = distanceTo(fighter.car, seen);
  if (!seen.isVisible) {
    if (distance < 5) bot.sightings.delete(target); // it is gone from there
    return { kind: 'hunt', goal: seen };
  }
  if (distance > trait.range * 1.4) return { kind: 'fight', goal: seen };
  const angle = Math.atan2(fighter.car.x - seen.x, fighter.car.z - seen.z) + bot.side * 0.8;
  const goal = { x: seen.x + Math.sin(angle) * trait.range, z: seen.z + Math.cos(angle) * trait.range };
  if (bot.nav.roomAt(goal.x, goal.z) === 0) bot.side *= -1; // a wall there: the other way round
  return { kind: 'fight', goal };
}

function ramPlan(bot) {
  const { fighter, target } = bot;
  if (!bot.isRamming || !target || fighter.health < RAM.health || target.safeTime > 0) return null;
  const seen = bot.sightings.get(target);
  if (!seen?.isVisible || distanceTo(fighter.car, seen) > RAM.reach) return null;
  return { kind: 'ram', goal: { x: seen.x + seen.vx * 0.3, z: seen.z + seen.vz * 0.3 } };
}

function collectPlan(bot, world) {
  const { items, health } = bot.fighter;
  if (items.every(Boolean)) return null;
  const isArmed = items.some(isThrown);
  const isWanted = (item) => {
    if (isThrown(item)) return true;
    if (!isArmed && items.some(Boolean)) return false; // the last free hand is for a weapon
    return item !== 'repair' || health < NO_KIT_ABOVE;
  };
  const box = nearestBox(bot, world, isWanted);
  return box && (!isArmed || distanceTo(bot.fighter.car, box) < DETOUR) ? { kind: 'collect', goal: box, box } : null;
}

/** Looks for a fight where the others are likely to be. */
function wanderPlan(bot) {
  if (bot.plan.kind === 'wander' && !isAtGoal(bot)) return bot.plan;
  let goal = randomSpot(bot);
  for (let i = 0; i < 20 && Math.hypot(goal.x, goal.z) > BUSY; i++) goal = randomSpot(bot);
  return { kind: 'wander', goal };
}

function think(bot, world, bots) {
  look(bot.sightings, world, bot.fighter, THINK_EVERY);
  noteEmptyBoxes(bot, world);
  bot.target = chooseTarget(bot, bots);
  bot.moodFor -= THINK_EVERY;
  if (bot.moodFor <= 0) {
    bot.moodFor = RAM.moodFor;
    bot.isRamming = bot.random() < bot.trait.rams * bot.skill.rams;
  }
  bot.plan = healPlan(bot, world)
    ?? (bot.hidesFor > 0 ? coverPlan(bot, world) : null)
    ?? fightPlan(bot)
    ?? ramPlan(bot)
    ?? collectPlan(bot, world)
    ?? wanderPlan(bot);
}

/** One bot's controls for one step. bots: all of them, so that they spread over the targets. */
export function controlBot(bot, bots, world, dt) {
  if (isWrecked(bot.fighter)) {
    clearMind(bot);
    return IDLE;
  }
  if (isHelpless(bot.fighter)) return IDLE;
  bot.throwsIn -= dt;
  bot.hidesFor -= dt;
  bot.thinksIn -= dt;
  if (bot.thinksIn <= 0 || !bot.plan.goal) {
    bot.thinksIn = THINK_EVERY;
    think(bot, world, bots);
  }
  const { plan, fighter } = bot;
  const isThere = (plan.kind === 'cover' && isAtGoal(bot)) || (plan.box && distanceTo(fighter.car, plan.goal) < ON_BOX);
  const driving = isThere ? IDLE : driveTo(bot.driver, bot.nav, fighter.car, plan.goal, bot.skill.pace, dt);
  return { ...driving, ...useItems(bot, world) };
}
