// A bot's mind: it looks around, picks somebody to shoot at, runs, strafes, and goes for medicine or hides when little
// of its own colour is left. It sees and does only what a player can: it needs a clear line to a rival, a moment to react, time to turn,
// and it misses. Its answer is the same controls object that a keyboard makes.
import { FULL } from './body-paint.js';
import { clearShare } from './collisions.js';
import { nearestMedicine } from './medicine.js';
import { GUN } from './paint-gun.js';
import { createPathWalker } from './path-walker.js';
import { PLAYER } from './player.js';

const THINK = 0.2; // seconds between two looks around
const EYES = 1.5;
const CHEST = 1;
const SIGHT = { metres: 42, half: 1.15, near: 5 }; // radians to each side; near: heard from behind too
const REACTION = { least: 0.25, most: 0.55 }; // seconds from seeing to shooting
const MEMORY = 4; // seconds a rival is looked for where it was last seen
const TURN = { rate: 9, fastest: 7 }; // per second; radians per second
const AIM = { least: 0.03, most: 0.065, every: 0.35, rate: 6, first: 2 }; // radians off; first: times more at first sight
const BURST = { fire: [0.7, 1.6], rest: [0.35, 0.9] }; // seconds
const DISTANCE = { near: 7, far: 15 }; // metres to the rival it likes
const FIRE_RANGE = 34;
const HIDE = { below: 45, time: 3, pause: 9, tries: 30, near: 4, far: 18 }; // share of the own colour, seconds, metres
const HEAL = { below: 70, enough: 75, far: 40 }; // share of the own colour below which it wants medicine when nobody is about; metres
const ROOF_TRIPS = 0.3; // share of the walks that lead onto a roof

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const limit = (value, most) => Math.max(-most, Math.min(most, value));
const distanceOf = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const chestOf = ({ x, y, z }) => ({ x, y: y + CHEST, z });
const eyesOf = ({ x, y, z }) => ({ x, y: y + EYES, z });

/** random(): 0..1, so a match can be played again. */
export function createBot(navMap, arena, random) {
  const between = (least, most) => least + (most - least) * random();
  const clumsiness = between(AIM.least, AIM.most); // every bot shoots a little better or worse
  const roofs = navMap.spots.filter(({ y }) => y > 3);
  const walker = createPathWalker(navMap, arena);

  let untilThought = random() * THINK; // not all at the same moment
  let team = null;
  let rival = null; // { id, seenFor, unseenFor, x, y, z } with the place where it was last seen
  let hideTime = 0; // seconds left for getting away: behind cover, or to a medicine pack
  let hidePause = 0;
  let strafe = { side: 1, left: 0 };
  let trigger = { isPulled: true, left: 0 };
  let miss = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, left: 0 };
  let look = null; // { yaw, pitch }

  const isRival = (self, other) => other.paint.team !== self.paint.team;

  function canSee(self, other) {
    const distance = distanceOf(self, other);
    if (distance > SIGHT.metres) return false;
    const aside = Math.abs(wrapAngle(Math.atan2(other.x - self.x, other.z - self.z) - self.yaw));
    const isKnown = rival?.id === other.id || self.hurtBy === other.id;
    if (aside > SIGHT.half && distance > SIGHT.near && !isKnown) return false;
    return clearShare(arena, eyesOf(self), chestOf(other), 0) === 1 || clearShare(arena, eyesOf(self), eyesOf(other), 0) === 1;
  }

  /** The nearest one in sight; the present rival and whoever it has painted most count as nearer. */
  function chooseRival(self, players) {
    const seen = players.filter((other) => isRival(self, other) && canSee(self, other));
    const worth = (other) => distanceOf(self, other) - other.paint.shares[self.paint.team] * 0.08 - (other.id === rival?.id ? 4 : 0);
    const best = seen.sort((a, b) => worth(a) - worth(b))[0];
    if (best) {
      const isSame = rival?.id === best.id;
      rival = { id: best.id, seenFor: isSame ? rival.seenFor : 0, unseenFor: 0, reaction: isSame ? rival.reaction : between(REACTION.least, REACTION.most), x: best.x, y: best.y, z: best.z };
    } else if (rival && (rival.unseenFor > MEMORY || !isRival(self, players[rival.id]))) rival = null;
  }

  /** A spot near by that the rivals cannot see; a few are tried, the nearest good one wins. */
  function findCover(self, players) {
    const threats = players.filter((other) => isRival(self, other) && distanceOf(self, other) < SIGHT.metres);
    const here = navMap.nearestSpot(self);
    let best = null;
    for (let i = 0; i < HIDE.tries; i++) {
      const angle = random() * Math.PI * 2;
      const metres = between(HIDE.near, HIDE.far);
      const spot = navMap.spots[navMap.nearestSpot({ x: self.x + Math.sin(angle) * metres, y: 0, z: self.z + Math.cos(angle) * metres })];
      if (!spot || spot === navMap.spots[here] || (best && distanceOf(self, spot) > distanceOf(self, best))) continue;
      if (threats.every((threat) => clearShare(arena, eyesOf(threat), chestOf(spot), 0) < 1)) best = spot;
    }
    return best;
  }

  /** Runs for the nearest pack. Returns the seconds that may take, 0 if there is none near by. */
  function goHeal(self, medicines) {
    const pack = nearestMedicine(medicines, self);
    if (!pack || distanceOf(self, pack) > HEAL.far || !walker.goTo(self, pack)) return 0;
    return (distanceOf(self, pack) / PLAYER.speed) * 1.5 + 1; // the way is not straight
  }

  function goHide(self, players) {
    const cover = findCover(self, players);
    return cover && walker.goTo(self, cover) ? HIDE.time + 2 : 0; // and the way there
  }

  /** Off to where the others are, or up onto a roof for the view. */
  function roam(self, players) {
    const others = players.filter((other) => isRival(self, other));
    if (others.length === 0 || random() < ROOF_TRIPS) {
      walker.goTo(self, roofs[Math.floor(random() * roofs.length)]);
      return;
    }
    const near = others.sort((a, b) => distanceOf(self, a) - distanceOf(self, b));
    const goal = near[Math.floor(random() ** 2 * near.length)]; // rather one near by
    walker.goTo(self, { x: goal.x + between(-9, 9), y: goal.y, z: goal.z + between(-9, 9) });
  }

  function think(self, { players, medicines }) {
    if (self.paint.team !== team) { // a new team: old friends are rivals now
      team = self.paint.team;
      rival = null;
      hideTime = 0;
      walker.stop();
    }
    chooseRival(self, players);
    const own = self.paint.shares[self.paint.team];
    if (own > HEAL.enough) hideTime = 0;
    if (own < HIDE.below && self.hurtAgo < 1.5 && hideTime === 0 && hidePause === 0) {
      hideTime = goHeal(self, medicines) || goHide(self, players);
      if (hideTime > 0) hidePause = HIDE.pause;
    }
    if (hideTime === 0 && walker.isDone) {
      if (own < HEAL.below && !(rival && rival.unseenFor === 0)) goHeal(self, medicines);
      if (walker.isDone && rival && rival.unseenFor > 0) walker.goTo(self, rival);
      if (walker.isDone && !(rival && rival.unseenFor === 0)) roam(self, players);
    }
    walker.straighten(self);
  }

  /** Sideways round the rival, nearer or further as it likes. */
  function dance(self, distance, dt) {
    strafe.left -= dt;
    if (strafe.left <= 0) strafe = { side: -strafe.side, left: between(0.4, 1.3), isJump: random() < 0.22 };
    const isJumping = Boolean(strafe.isJump);
    strafe.isJump = false;
    const toward = distance > DISTANCE.far ? 1 : distance < DISTANCE.near ? -0.7 : 0.15;
    const x = (rival.x - self.x) / distance;
    const z = (rival.z - self.z) / distance;
    return { x: x * toward - z * strafe.side * 0.9, z: z * toward + x * strafe.side * 0.9, isJumping };
  }

  function aimAt(self, target, dt) {
    const distance = distanceOf(self, target);
    const flight = distance / GUN.speed;
    miss.left -= dt;
    if (miss.left <= 0) {
      const most = clumsiness * (1 + AIM.first * Math.exp(-rival.seenFor * 1.5));
      miss = { ...miss, toYaw: between(-most, most) * 1.4, toPitch: between(-most, most), left: AIM.every };
    }
    const ease = 1 - Math.exp(-AIM.rate * dt);
    miss.yaw += (miss.toYaw - miss.yaw) * ease;
    miss.pitch += (miss.toPitch - miss.pitch) * ease;
    const dx = target.x + target.vx * flight - self.x;
    const dz = target.z + target.vz * flight - self.z;
    return { yaw: Math.atan2(dx, dz) + miss.yaw, pitch: Math.atan2(target.y + CHEST - self.y - 1.2, Math.hypot(dx, dz)) + miss.pitch, distance };
  }

  function turnTo(wanted, dt) {
    const share = 1 - Math.exp(-TURN.rate * dt);
    look.yaw += limit(wrapAngle(wanted.yaw - look.yaw) * share, TURN.fastest * dt);
    look.pitch += limit((wanted.pitch - look.pitch) * share, TURN.fastest * dt);
  }

  function pullTrigger(dt) {
    trigger.left -= dt;
    if (trigger.left <= 0) trigger = { isPulled: !trigger.isPulled, left: between(...(trigger.isPulled ? BURST.rest : BURST.fire)) };
    return trigger.isPulled;
  }

  return {
    /** The controls for one step of match.js. */
    control(self, match, dt) {
      const { players } = match;
      look ??= { yaw: self.yaw, pitch: 0 };
      hideTime = Math.max(0, hideTime - dt);
      hidePause = Math.max(0, hidePause - dt);
      untilThought -= dt;
      if (untilThought <= 0) {
        if (rival) rival.unseenFor += THINK; // set back to 0 if it is in sight
        think(self, match);
        untilThought += THINK;
      }

      const isInSight = rival !== null && rival.unseenFor === 0;
      const isHiding = hideTime > 0;
      let way = walker.step(self, dt);
      let isFiring = false;
      if (isInSight) {
        const target = players[rival.id];
        Object.assign(rival, { x: target.x, y: target.y, z: target.z });
        rival.seenFor += dt;
        const wanted = aimAt(self, target, dt);
        turnTo(wanted, dt);
        const isOnTarget = Math.abs(wrapAngle(wanted.yaw - look.yaw)) < 0.12;
        isFiring = rival.seenFor > rival.reaction && wanted.distance < FIRE_RANGE && isOnTarget && target.safe === 0 && pullTrigger(dt);
        if (!isHiding && self.isGrounded && wanted.distance < DISTANCE.far * 1.6) {
          walker.stop();
          way = dance(self, wanted.distance, dt);
        } else if (!isHiding && walker.isDone) walker.goTo(self, target);
      } else if (way.x !== 0 || way.z !== 0) turnTo({ yaw: Math.atan2(way.x, way.z), pitch: 0 }, dt);

      const sin = Math.sin(look.yaw);
      const cos = Math.cos(look.yaw);
      const metres = isInSight ? distanceOf(self, rival) : 10;
      return {
        ...look,
        ahead: way.x * sin + way.z * cos,
        aside: -way.x * cos + way.z * sin,
        isJumping: way.isJumping,
        isFiring,
        aim: { x: self.x + sin * Math.cos(look.pitch) * metres, y: self.y + 1.2 + Math.sin(look.pitch) * metres, z: self.z + cos * Math.cos(look.pitch) * metres },
      };
    },
  };
}
