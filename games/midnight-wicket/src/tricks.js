// The ghost bowlers' tricks: what each one does to a ball. Plain logic, no DOM.
// A trick can bend the ball's clock (warp: real seconds since release → seconds along the normal flight),
// push it sideways, hide it, or send a false ball with it. Each trick only fills in what it changes.
// power = how hard the trick is (1 in the first five overs, more after that).

const plain = {
  warp: (params, t) => t,
  sideways: () => 0,
  visibility: () => 1,
  fakeClock: () => null,
};

export const TRICKS = {
  // late reverse swing: the ball tails away at the end, and its pace is harder to read
  swing: {
    ...plain,
    prepare: (random, power) => ({ amount: (0.22 + random() * 0.28) * power * (random() < 0.5 ? -1 : 1), paceJitter: 0.12 * power }),
    sideways: (params, t, stumpsT) => params.amount * Math.pow(Math.min(1, t / stumpsT), 3),
  },
  // the ball fades away in the middle of its flight and comes back just before the bat
  vanish: {
    ...plain,
    prepare: (random, power) => ({ from: 0.22 + random() * 0.12, length: Math.min(0.62, 0.36 + 0.12 * power + random() * 0.08) }),
    visibility: (params, t, contactT) => {
      const k = t / contactT;
      const edge = 0.06; // fade in and out over this share of the flight
      const depthInside = Math.min(k - params.from, params.from + params.length - k) / edge; // < 0 outside the gap
      return 1 - Math.min(1, Math.max(0, depthInside));
    },
  },
  // the ball stops dead in the air for a moment, then carries on
  stall: {
    ...plain,
    prepare: (random, power) => ({ at: 0.2 + random() * 0.18, hold: random() < 0.2 ? 0 : (0.14 + random() * 0.22) * power }),
    warp: (params, t) => {
      if (t < params.at) return t;
      if (t < params.at + params.hold) return params.at + (t - params.at) * 0.06;
      return t - params.hold * 0.94;
    },
  },
  // two balls come down the pitch; the pale one is a lie and arrives at another moment
  twin: {
    ...plain,
    prepare: (random, power) => ({ fakeRate: random() < 0.5 ? 1 + 0.1 * power + random() * 0.06 : 1 - 0.09 * power - random() * 0.05, fakeSide: (random() - 0.5) * 0.5 }),
    fakeClock: (params, t) => t * params.fakeRate,
  },
  // a hand comes out of the pitch where the ball lands, holds it for a moment and lets it go
  hands: {
    ...plain,
    prepare: (random, power) => ({ hold: random() < 0.25 ? 0 : (0.1 + random() * 0.2) * power }),
    warp: (params, t, bounceT) => {
      if (t < bounceT) return t;
      if (t < bounceT + params.hold) return bounceT;
      return t - params.hold;
    },
  },
};
