// When a bot throws, uses or swaps what it carries, and how well it aims.
import { isSheltered } from './fighter.js';
import { ITEMS, isThrown } from './items.js';
import { canSeeSpot } from './bot-eyes.js';

const DESPERATE = 15; // health: heals even in plain sight
const NEAREST = { still: 3, blast: 7 }; // metres; a nearer blast would hurt the bot too
const BLIND_LOB = 1.5; // seconds after losing sight in which it still lobs over the container
const SHIELD_AT = { car: 24, thrown: 16, health: 60 }; // metres, metres, health
const NITRO_FROM = { ram: 7, other: 22 }; // metres of clear straight ahead
const PAINTED_ERROR = 3; // times

const distanceTo = (car, spot) => Math.hypot(spot.x - car.x, spot.z - car.z);
const enemiesInView = (bot) => [...bot.sightings.values()].filter((seen) => seen.isVisible);

function isUnderFire({ fighter }, world) {
  const { car } = fighter;
  return world.thrown.some((thrown) => thrown.owner !== fighter && distanceTo(car, thrown) < SHIELD_AT.thrown
    && thrown.vx * (car.x - thrown.x) + thrown.vz * (car.z - thrown.z) > 0 && canSeeSpot(world.arena, car, thrown));
}

/** Where to throw this item now, or null. */
function aimAt(bot, item) {
  const { fighter, target, skill } = bot;
  const seen = target && bot.sightings.get(target);
  if (!seen || isSheltered(target)) return null;
  const { use, speed, reach } = ITEMS[item];
  const distance = distanceTo(fighter.car, seen);
  if (distance < (reach ? NEAREST.blast : NEAREST.still) || distance > skill.reach[use]) return null;
  const isReady = seen.isVisible ? seen.time >= skill.reacts : use === 'lob' && seen.time < BLIND_LOB;
  if (!isReady) return null;
  const flight = use !== 'lob' ? distance / speed : 1.12 + distance * 0.018; // as in flight.js
  const error = skill.error * (fighter.paintTime > 0 ? PAINTED_ERROR : 1) * distance;
  const miss = () => (bot.random() + bot.random() - 1) * 2 * error; // mostly small, at times wide
  const { x, z, vx, vz } = seen.isVisible ? target.car : seen; // its eyes only look now and then: aim where the car is now
  return { x: x + vx * flight * skill.leads + miss(), z: z + vz * flight * skill.leads + miss() };
}

/** Both hands full and no weapon: the shield or nitro has to go. */
const needsRoom = ({ items }) => items.every(Boolean) && !items.some(isThrown);

/** Is now the time for this one? */
const isTimeFor = {
  repair(bot) {
    const { fighter, trait } = bot;
    if (fighter.healLeft > 0) return false;
    const isHidden = enemiesInView(bot).length === 0;
    return fighter.health < DESPERATE || (isHidden && fighter.health < trait.healsBelow + 10);
  },
  shield(bot, world) {
    const { fighter, skill } = bot;
    if (fighter.shieldTime > 0) return false;
    const isChased = enemiesInView(bot).some((seen) => seen.time > skill.reacts && distanceTo(fighter.car, seen) < SHIELD_AT.car);
    return (isChased && fighter.health < SHIELD_AT.health) || isUnderFire(bot, world) || needsRoom(fighter);
  },
  nitro({ fighter, plan: { kind, goal }, nav }) {
    const { car } = fighter;
    const off = Math.atan2(goal.x - car.x, goal.z - car.z) - car.yaw;
    const isFar = distanceTo(car, goal) > (NITRO_FROM[kind] ?? NITRO_FROM.other);
    return (isFar || needsRoom(fighter)) && Math.cos(off) > 0.97 && nav.canDriveStraight(car, goal);
  },
};

/** { aim } for a throw, {} for anything else to use now, null to keep it. */
function wayToUse(bot, world, item) {
  if (!item) return null;
  if (!isThrown(item)) return isTimeFor[item](bot, world) ? {} : null;
  const aim = bot.throwsIn <= 0 ? aimAt(bot, item) : null;
  return aim && { aim };
}

/** This step's { isUsing, isSwapping, aim }. */
export function useItems(bot, world) {
  const [inHand, inReserve] = bot.fighter.items;
  const way = wayToUse(bot, world, inHand);
  if (!way) return { isSwapping: wayToUse(bot, world, inReserve) !== null };
  if (way.aim) {
    bot.throwsIn = bot.skill.gap * (0.7 + bot.random() * 0.6);
    bot.hidesFor = bot.trait.hides;
  }
  return { isUsing: true, aim: way.aim, isAimExact: true }; // its misses are its own
}
