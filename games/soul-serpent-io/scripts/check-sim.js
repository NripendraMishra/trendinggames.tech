// Headless checks of the rules: growing, body spacing, the arena; deaths (body, wall, head to head, own body safe),
// food left by the dead, boost; the save; a 3-minute bots-only match; the match rules (solo, 2 Player rounds) and whole
// games of both modes with bots at the controls. Run: npm run check-sim
import { DT, ARENA_RADIUS, FOOD_COUNT, createWorld, addSnake, steerTo, setBoost, step, lengthOf, revive, spawnPoint } from '../src/sim.js';
import { SKILLS, createBrain, thinkBot } from '../src/bots.js';
import { createSolo, updateSolo, createParty, updateParty, nextRound, rankOf, SOLO_TIME, ROUND_TIME } from '../src/match.js';
import { createGame, updateGame } from '../src/game.js';
import { readProgress, recordSolo } from '../src/save.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};

const world = createWorld(7);
const snake = addSnake(world, { x: 0, y: 0, angle: 0 });
const startMass = snake.mass;
let maxGap = 0;
let maxOut = 0;
for (let i = 0; i < 60 / DT; i++) {
  let best = null;
  let bestD = Infinity;
  for (const f of world.food) {
    const d = (f.x - snake.x) ** 2 + (f.y - snake.y) ** 2;
    if (d < bestD) [best, bestD] = [f, d];
  }
  steerTo(snake, Math.atan2(best.y - snake.y, best.x - snake.x));
  step(world, DT);
  for (let j = 1; j < snake.points.length; j++) {
    const a = snake.points[j - 1];
    const b = snake.points[j];
    maxGap = Math.max(maxGap, Math.hypot(a.x - b.x, a.y - b.y));
  }
  maxOut = Math.max(maxOut, Math.hypot(snake.x, snake.y) - ARENA_RADIUS);
}
const bodyLength = (snake.points.length - 1) * 8;
console.log(`mass ${startMass} → ${snake.mass} in 60 s, ${snake.points.length} points`);
check(snake.mass > startMass + 40, 'a food-chasing snake grows (more than 40 mass in 60 s)');
check(Math.abs(bodyLength - lengthOf(snake.mass)) <= 8, 'body length matches the mass');
check(maxGap <= 8.001, 'body points never more than one spacing apart');
check(maxOut <= 0, 'the head never leaves the arena');
check(world.food.length === FOOD_COUNT, 'eaten food is replaced');

// the wall kills
{
  const w = createWorld(3);
  const s = addSnake(w, { x: ARENA_RADIUS - 150, y: 0, angle: 0 });
  let died = null;
  for (let i = 0; i < 3 / DT && !died; i++) {
    step(w, DT);
    died = w.events.find((e) => e.type === 'death');
  }
  check(died && died.cause === 'wall' && !s.alive, 'driving into the wall kills');
}

// a head that runs into another snake's body dies; the body's owner gets the kill
{
  const w = createWorld(4);
  const wall = addSnake(w, { x: 0, y: 0, angle: Math.PI / 2, mass: 40 }); // body lies along y < 0 ... going down
  const runner = addSnake(w, { x: -200, y: -150, angle: 0, mass: 10 });
  steerTo(wall, Math.PI / 2);
  let died = null;
  for (let i = 0; i < 3 / DT && !died; i++) {
    steerTo(runner, 0);
    step(w, DT);
    died = w.events.find((e) => e.type === 'death');
  }
  check(died && died.snake === runner && died.cause === 'body' && wall.alive && wall.kills === 1, 'a head into another body dies, the other snake gets the kill');
}

// own body is safe: a snake turning in a tight circle forever never dies
{
  const w = createWorld(5);
  const s = addSnake(w, { x: 0, y: 0, angle: 0, mass: 200 });
  for (let i = 0; i < 20 / DT; i++) {
    steerTo(s, s.angle + 1.5);
    step(w, DT);
  }
  check(s.alive, 'a long snake circling through its own body stays alive');
}

// head to head: the shorter dies; the same length, both die
{
  const w = createWorld(6);
  const big = addSnake(w, { x: -60, y: 0, angle: 0, mass: 50 });
  const small = addSnake(w, { x: 60, y: 0, angle: Math.PI, mass: 20 });
  for (let i = 0; i < 1 / DT && big.alive && small.alive; i++) step(w, DT);
  check(big.alive && !small.alive, 'head to head: the shorter snake dies');
  const w2 = createWorld(6);
  w2.food.length = 0; // nothing to eat on the way, so both stay the same length
  const a = addSnake(w2, { x: -60, y: 0, angle: 0, mass: 30 });
  const b = addSnake(w2, { x: 60, y: 0, angle: Math.PI, mass: 30 });
  for (let i = 0; i < 1 / DT && (a.alive || b.alive); i++) step(w2, DT);
  check(!a.alive && !b.alive, 'head to head, same length: both die');
}

// a dead snake leaves food worth 75% of its mass
{
  const w = createWorld(8);
  const s = addSnake(w, { x: ARENA_RADIUS - 400, y: 0, angle: 0, mass: 120 });
  const before = w.food.reduce((t, f) => t + f.value, 0);
  let mass = 0;
  for (let i = 0; i < 3 / DT && s.alive; i++) {
    mass = s.mass;
    step(w, DT);
  }
  const added = w.food.reduce((t, f) => t + f.value, 0) - before;
  check(Math.abs(added - mass * 0.75) < 6, `a dead snake leaves ~75% of its mass as food (${added.toFixed(1)} of ${mass.toFixed(1)})`);
}

// boost: faster, costs mass, leaves crumbs, stops at the minimum mass
{
  const w = createWorld(9);
  w.food.length = 0; // nothing to eat on the way
  const a = addSnake(w, { x: -1000, y: -100, angle: 0, mass: 40 });
  const b = addSnake(w, { x: -1000, y: 100, angle: 0, mass: 40 });
  setBoost(a, true);
  for (let i = 0; i < 1 / DT; i++) step(w, DT);
  check(a.x - b.x > 150, `boost is faster (${(a.x - b.x).toFixed(0)} px ahead after 1 s)`);
  check(a.mass < 36 && a.mass > 34, `boost costs about 5 mass a second (${a.mass.toFixed(1)})`);
  check(w.food.length >= 2, 'boost leaves crumbs behind');
  for (let i = 0; i < 10 / DT; i++) step(w, DT);
  check(a.mass > 11 && a.mass <= 12.1, `boost stops at the minimum mass (${a.mass.toFixed(1)})`);
}

// a 3-minute match of 12 bots: no errors, bots eat and fight, they do not just crash into walls
{
  const w = createWorld(11);
  const brains = new Map();
  const skills = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2];
  for (let i = 0; i < 12; i++) {
    const s = addSnake(w, { ...spawnPoint(w), mass: 10 + Math.floor(w.random() * 60), look: i });
    brains.set(s, createBrain(SKILLS[skills[i]], w.random));
  }
  const deaths = { wall: 0, body: 0, head: 0 };
  const bySkill = [0, 0, 0];
  const down = new Map();
  let maxMass = 0;
  const t0 = performance.now();
  for (let i = 0; i < 180 / DT; i++) {
    for (const [s, br] of brains) if (s.alive) thinkBot(w, s, br, DT);
    step(w, DT);
    for (const e of w.events) {
      if (e.type !== 'death') continue;
      deaths[e.cause]++;
      bySkill[skills[e.snake.id]]++;
      down.set(e.snake, w.time);
    }
    for (const [s, t] of down) if (w.time - t > 2.5) (revive(s, spawnPoint(w)), down.delete(s));
    for (const s of w.snakes) maxMass = Math.max(maxMass, s.mass);
  }
  const ms = (performance.now() - t0) / (180 / DT);
  const total = deaths.wall + deaths.body + deaths.head;
  console.log(`bots match: deaths ${JSON.stringify(deaths)}, by skill easy/normal/hard ${bySkill.join('/')}, biggest ${maxMass.toFixed(0)}, ${ms.toFixed(2)} ms per step, ${w.food.length} food`);
  // about one death every 2-3 s among 12 bots: busy, like an .io arena; balance is tuned again in step 3
  check(total >= 6 && total <= 100, 'bots kill each other, but each bot lives about 20 s or more on average');
  check(deaths.wall <= total * 0.25, 'few deaths are into the wall (bots see it)');
  check(bySkill[0] / 4 >= bySkill[2] / 4, 'easy bots die at least as often as hard ones');
  check(maxMass > 150, 'some bot grows big');
  check(ms < 2, 'one step of a full match takes under 2 ms');
}

// solo rules: dying ends the match as lost; alive at the end, the rank decides won / survived
{
  const w = createWorld(12);
  const p = addSnake(w, { x: 0, y: 0, mass: 50 });
  const others = [20, 80, 90, 30].map((mass, i) => addSnake(w, { x: 300 * (i + 1), y: 500, mass }));
  const m = createSolo();
  updateSolo(m, w, p, DT);
  check(!m.over && m.timeLeft < SOLO_TIME, 'solo: the clock runs while the player lives');
  check(rankOf(w, p) === 3, 'rank counts the living snakes longer than the player');
  updateSolo(m, w, p, SOLO_TIME);
  check(m.over && m.outcome === 'won' && m.rank === 3, 'solo: alive at the end in the top 3 wins');
  const m2 = createSolo();
  others[0].mass = 200;
  updateSolo(m2, w, p, SOLO_TIME + 1);
  check(m2.outcome === 'survived' && m2.rank === 4, 'solo: alive at the end but rank 4 = survived');
  const m3 = createSolo();
  p.alive = false;
  updateSolo(m3, w, p, DT);
  check(m3.over && m3.outcome === 'lost', 'solo: the player dies = lost at once');
}

// party rules: the last player alive takes the round, time goes to the longest, first to 2 wins
{
  const a = { alive: true, mass: 40 };
  const b = { alive: true, mass: 30 };
  const d = createParty(2);
  b.alive = false;
  updateParty(d, [a, b], DT);
  check(d.roundResult?.winner === 0 && d.wins[0] === 1 && !d.over, 'party of 2: P2 dies, P1 takes the round');
  nextRound(d);
  b.alive = true;
  updateParty(d, [a, b], ROUND_TIME);
  check(d.roundResult?.winner === 0 && d.roundResult.why === 'time' && d.over && d.winner === 0, 'party: time up, the longest wins; 2 rounds win the match');
  const d2 = createParty(2);
  a.alive = b.alive = false;
  updateParty(d2, [a, b], DT);
  check(d2.roundResult?.winner === null && d2.wins.join() === '0,0', 'party: the last two die at once = a draw, nobody scores');
  const d3 = createParty(2);
  a.alive = b.alive = true;
  b.mass = 40.2; // shows as 40, same as P1
  updateParty(d3, [a, b], ROUND_TIME);
  check(d3.roundResult?.winner === null, 'party: time up with a tie at the top = a draw');
}
{
  const ps = [40, 50, 30, 20].map((mass) => ({ alive: true, mass }));
  const d = createParty(4);
  ps[0].alive = false;
  ps[3].alive = false;
  updateParty(d, ps, DT);
  check(!d.roundResult, 'party of 4: the round goes on while 2 are still alive');
  ps[1].alive = false;
  updateParty(d, ps, DT);
  check(d.roundResult?.winner === 2 && d.wins.join() === '0,0,1,0', 'party of 4: the last one alive (P3) takes the round');
  const d2 = createParty(3);
  const qs = [60, 50, 90].map((mass) => ({ alive: true, mass }));
  qs[2].alive = false; // the longest is dead and does not count
  updateParty(d2, qs, ROUND_TIME);
  check(d2.roundResult?.winner === 0, 'party of 3: time up, the longest LIVING player wins');
}

/** A bot brain at a player's controls, for whole-game runs. */
function botControls(game, brains) {
  return game.players.map((p) => {
    if (!p.alive) return null;
    let br = brains.get(p);
    if (!br) brains.set(p, (br = createBrain(SKILLS[1], game.world.random)));
    thinkBot(game.world, p, br, DT);
    return { angle: p.want, boost: p.boost };
  });
}

// whole solo games with a normal bot playing: they end, and how they end (balance, for the report)
{
  const outcomes = { lost: 0, survived: 0, won: 0 };
  const lifeAtLoss = [];
  let errors = 0;
  for (let seed = 1; seed <= 20; seed++) {
    try {
      const g = createGame(1, seed);
      const brains = new Map();
      for (let i = 0; i < (SOLO_TIME + 1) / DT && !g.match.over; i++) updateGame(g, DT, botControls(g, brains));
      outcomes[g.match.outcome]++;
      if (g.match.outcome === 'lost') lifeAtLoss.push(SOLO_TIME - g.match.timeLeft);
    } catch (e) {
      errors++;
      console.log(e);
    }
  }
  const avg = lifeAtLoss.length ? lifeAtLoss.reduce((t, x) => t + x, 0) / lifeAtLoss.length : 0;
  console.log(`solo, normal bot as player, 20 games: ${JSON.stringify(outcomes)}, lost after ${avg.toFixed(0)} s on average`);
  check(errors === 0 && outcomes.lost + outcomes.survived + outcomes.won === 20, 'solo: 20 whole games end without errors');
}

// whole party games of 2, 3 and 4 with bots at every player's controls: someone wins, rounds restart cleanly
for (const n of [2, 3, 4]) {
  let errors = 0;
  let ended = 0;
  let rounds = 0;
  let maxRound = 0;
  for (let seed = 1; seed <= 12; seed++) {
    try {
      const g = createGame(n, seed);
      const brains = new Map();
      let lastWorld = g.world;
      for (let i = 0; i < 1200 / DT && !g.match.over; i++) {
        updateGame(g, DT, botControls(g, brains));
        if (g.world !== lastWorld) {
          lastWorld = g.world;
          brains.clear();
          if (!g.players.every((p) => p.alive) || g.world.snakes.length !== n + 4) throw new Error('bad new round');
        }
      }
      if (g.match.over) ended++;
      rounds += g.match.round;
      maxRound = Math.max(maxRound, g.match.round);
    } catch (e) {
      errors++;
      console.log(e);
    }
  }
  console.log(`party of ${n}, bots at the controls, 12 games: ${ended} ended, ${(rounds / 12).toFixed(1)} rounds on average, longest ${maxRound}`);
  check(errors === 0 && ended === 12, `party of ${n}: 12 whole games end with a winner, new rounds start with everyone alive`);
}

// the save: broken or missing data starts fresh; a solo match counts as played, top 3 and best length
{
  const fresh = readProgress(null);
  check(JSON.stringify(readProgress('{bad json')) === JSON.stringify(fresh) && readProgress('{"best":-3,"played":"x","top3":2}').best === 0, 'save: broken data starts fresh, bad numbers count as 0');
  const prog = readProgress('{"best":120,"played":4,"top3":1}');
  const isBest = recordSolo(prog, { outcome: 'won' }, 150);
  check(isBest && prog.best === 150 && prog.played === 5 && prog.top3 === 2, 'save: a top 3 finish with a longer snake is counted and is a new best');
  check(readProgress('{"muted":true}').muted === true && readProgress('{"muted":1}').muted === false, 'save: sound off is remembered, only a real true counts');
  const notBest = recordSolo(prog, { outcome: 'lost' }, 90);
  check(!notBest && prog.best === 150 && prog.played === 6 && prog.top3 === 2, 'save: a loss counts as played only');
}

process.exit(failed ? 1 : 0);
