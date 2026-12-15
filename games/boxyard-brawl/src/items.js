// What each power-up does, in numbers. roll = along the ground, lob = up and over, self = used on the spot.
export const ITEMS = {
  tyre: { use: 'roll', speed: 42, radius: 0.5, bounces: 3, life: 4, knock: { push: 13, lift: 4, spin: 5 } },
  magnet: { use: 'roll', speed: 38, radius: 0.45, bounces: 0, life: 1.5, pullTime: 2 },
  barrel: { use: 'lob', radius: 0.55, reach: 7, knock: { push: 16, lift: 7.5, spin: 6 } },
  paint: { use: 'lob', radius: 0.4, reach: 4.5, paintTime: 5 },
  nitro: { use: 'self', boostTime: 2 },
  shield: { use: 'self', shieldTime: 5 },
};

export const JACKPOT = ['barrel', 'magnet']; // the roof box fills both hands at once
export const isThrown = (item) => Boolean(item) && ITEMS[item].use !== 'self';
