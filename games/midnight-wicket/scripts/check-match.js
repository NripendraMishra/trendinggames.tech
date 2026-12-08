// Bot players chase many targets to check the match is fair: a careless tapper must (nearly) always lose,
// a good player must usually win, and the tricks must actually cost an average player.
// usage: npm run check-match [-- --n 200]
import { createMatch, stepMatch, FORMATS } from '../src/match.js';
import { swing, timesOf, SWING_LEAD } from '../src/sim.js';

const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 200;

// how each bot reads a ball: spread of its timing (s), and how often each trick fools it
const BOTS = {
  careless: { random: true },
  casual: { sigma: 0.085, fooledBy: { vanish: 0.45, twin: 0.4, stall: 0.45, hands: 0.45, swing: 0.15 } },
  good: { sigma: 0.05, fooledBy: { vanish: 0.18, twin: 0.15, stall: 0.18, hands: 0.18, swing: 0.05 } },
  expert: { sigma: 0.03, fooledBy: {} },
};
// what each bot must manage (share of matches won), per format
const LIMITS = { careless: [0, 0.03], casual: [0.15, 0.5], good: [0.6, 1], expert: [0.85, 1] };

function plannedTap(bot, delivery, random) {
  const real = timesOf(delivery);
  if (bot.random) return random() * real.stumps;
  let aim = real.contact;
  if (random() < (bot.fooledBy[delivery.trick] ?? 0)) {
    // fooled: times the ball it expected (no stop, no hold) or the false twin, or loses it in the dark
    if (delivery.trick === 'twin') aim = delivery.contactT / delivery.params.fakeRate;
    else if (delivery.trick === 'vanish') aim += gauss(random) * 0.12;
    else aim = delivery.contactT;
  }
  return aim - SWING_LEAD + gauss(random) * bot.sigma;
}

function playMatch(format, bot, seed) {
  const match = createMatch(format, seed);
  const random = mulberry(seed * 7919);
  let plan = null;
  let ballsSeen = -1;
  while (match.status === 'play') {
    const { innings } = match;
    if (innings.phase === 'runup' && ballsSeen !== innings.balls && innings.delivery) {
      plan = plannedTap(bot, innings.delivery, random);
      ballsSeen = innings.balls;
    }
    if (innings.phase === 'flight' && plan !== null && innings.t >= plan) {
      swing(innings);
      plan = null;
    }
    stepMatch(match);
  }
  return match;
}

let failed = false;
for (const [formatName, format] of Object.entries(FORMATS)) {
  console.log(`\n${formatName}: ${format.overs} overs, ${format.wickets} wickets, target ${format.target.join('-')}`);
  for (const [name, bot] of Object.entries(BOTS)) {
    let wins = 0;
    let runs = 0;
    const reasons = {};
    for (let i = 0; i < N; i++) {
      const match = playMatch(format, bot, 1000 + i);
      if (match.status === 'won') wins++;
      runs += match.innings.runs;
      reasons[match.reason] = (reasons[match.reason] || 0) + 1;
    }
    const share = wins / N;
    const [min, max] = LIMITS[name];
    const isOk = share >= min && share <= max;
    if (!isOk) failed = true;
    console.log(`  ${isOk ? 'ok  ' : 'FAIL'} ${name.padEnd(9)} won ${(share * 100).toFixed(0).padStart(3)}% (want ${min * 100}-${max * 100}%)  avg runs ${(runs / N).toFixed(1)}  ${JSON.stringify(reasons)}`);
  }
}
process.exit(failed ? 1 : 0);

function gauss(random) {
  return Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
