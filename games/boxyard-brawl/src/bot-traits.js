// Who the bots are and how good they are, in numbers.

// healsBelow: health. range: metres it likes to fight at. rams: chance to charge with empty hands.
// hides: seconds it takes cover after a throw. likes: how many times nearer a box seems;
// kept small, as rockets are the strongest: who passes them by for a tyre loses.
export const TRAITS = [
  { name: 'Boomer', healsBelow: 25, range: 11, rams: 0.35, hides: 0, likes: { rocket: 1.3 } }, // always on the attack
  { name: 'Shadow', healsBelow: 40, range: 17, rams: 0, hides: 1.6, likes: { paint: 1.2, magnet: 1.2, shield: 1.2, repair: 1.4 } }, // hits and hides
  { name: 'Hawk', healsBelow: 35, range: 19, rams: 0.1, hides: 0, likes: { tyre: 1.3 } }, // from afar
  { name: 'Tank', healsBelow: 20, range: 8, rams: 0.5, hides: 0, likes: { nitro: 1.4, shield: 1.3 } }, // drives into you
];

/** A plain driver for the player's own car: behind the menu, and in the checks. */
export const STAND_IN = { name: 'You', healsBelow: 35, range: 15, rams: 0.2, hides: 0, likes: {} };

// reacts: seconds from seeing a car to throwing at it. error: radians the aim is off, as a rule.
// leads: share of the target's movement allowed for. gap: seconds between throws.
// reach: metres it throws at most; a better driver waits for a surer throw.
// pace: m/s it dares to drive (the car does 22.5). rams: times its trait's chance to charge.
export const SKILLS = {
  easy: { reacts: 1.5, error: 0.3, leads: 0.2, gap: 3.2, reach: { roll: 36, lob: 28, rocket: 40 }, pace: 14, rams: 0.4 },
  normal: { reacts: 0.7, error: 0.18, leads: 0.7, gap: 1.5, reach: { roll: 30, lob: 22, rocket: 34 }, pace: 19, rams: 1 },
  hard: { reacts: 0.2, error: 0.02, leads: 0.95, gap: 0.4, reach: { roll: 17, lob: 12, rocket: 24 }, pace: 22, rams: 1.5 },
};
