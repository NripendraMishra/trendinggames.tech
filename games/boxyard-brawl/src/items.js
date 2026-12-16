// What each power-up does, in numbers. roll = along the ground, lob = up and over, rocket = after a car,
// self = used on the spot. reach: it goes off and catches every car this near. damage is out of a car's 100 health.

// turn: rad/s it bends after its car, so a hard turn or a container shakes it off
const ROCKET = { use: 'rocket', speed: 42, radius: 0.35, life: 1.7, turn: 0.8 };

export const ITEMS = {
  tyre: { use: 'roll', damage: 25, speed: 42, radius: 0.5, bounces: 3, life: 4, knock: { push: 13, lift: 4, spin: 5 } },
  magnet: { use: 'roll', damage: 10, speed: 38, radius: 0.45, bounces: 0, life: 1.5, pullTime: 2 },
  paint: { use: 'lob', damage: 10, radius: 0.4, reach: 4.5, paintTime: 5 },
  boom: { ...ROCKET, damage: 40, reach: 5, knock: { push: 14, lift: 7, spin: 6 } },
  sky: { ...ROCKET, damage: 25, knock: { push: 4, lift: 13.5, spin: 5 } }, // higher than a container
  flip: { ...ROCKET, damage: 25, knock: { push: 6, lift: 8, spin: 0 } },
  turbo: { ...ROCKET, damage: 10, crashDamage: 30 },
  nitro: { use: 'self', boostTime: 2 },
  shield: { use: 'self', shieldTime: 5 },
  repair: { use: 'self', heal: 50, healTime: 3 },
};

export const ROCKETS = ['boom', 'sky', 'flip', 'turbo'];
export const isRocket = (item) => ROCKETS.includes(item);

/** What comes out of a box. A rocket box holds any of the four; the jackpot on the roofs fills both hands. */
export function openBox(box, random) {
  const pickRocket = () => ROCKETS[Math.floor(random() * ROCKETS.length)];
  if (box === 'rocket') return [pickRocket()];
  if (box === 'jackpot') return [pickRocket(), 'magnet'];
  return [box];
}

const RETURNS_AFTER = { rocket: 6, repair: 30 }; // a kit is rare, or nobody would ever be wrecked
const USUALLY_AFTER = 8;

/** Seconds until a box that was taken is full again. */
export const returnTime = (box) => RETURNS_AFTER[box] ?? USUALLY_AFTER;

/** Also for what is written on a box. */
export const isThrown = (item) => item === 'rocket' || item === 'jackpot' || (Boolean(item) && ITEMS[item].use !== 'self');
