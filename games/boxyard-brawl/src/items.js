// What each power-up does, in numbers. roll = along the ground, lob = up and over, self = used on the spot.
// damage is out of a car's 100 health.
export const ITEMS = {
  tyre: { use: 'roll', damage: 25, speed: 42, radius: 0.5, bounces: 3, life: 4, knock: { push: 13, lift: 4, spin: 5 } },
  magnet: { use: 'roll', damage: 10, speed: 38, radius: 0.45, bounces: 0, life: 1.5, pullTime: 2 },
  barrel: { use: 'lob', damage: 40, radius: 0.55, reach: 7, knock: { push: 16, lift: 7.5, spin: 6 } },
  paint: { use: 'lob', damage: 10, radius: 0.4, reach: 4.5, paintTime: 5 },
  nitro: { use: 'self', boostTime: 2 },
  shield: { use: 'self', shieldTime: 5 },
  repair: { use: 'self', heal: 50, healTime: 3, returnsAfter: 30 }, // a rare box, or nobody would ever be wrecked
};

export const JACKPOT = ['barrel', 'magnet']; // the roof box fills both hands at once
export const isThrown = (item) => Boolean(item) && ITEMS[item].use !== 'self';
