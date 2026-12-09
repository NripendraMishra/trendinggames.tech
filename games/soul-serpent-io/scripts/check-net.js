// Checks the online play end to end on this machine: a real server (any free port) and real WebSocket pages, each
// running the page's copy of the room (src/online.js) 60 times a second. Compares the copy with the server's own
// world: your head and body, the other snakes' bodies, the food; then turning, two players in one room, leaving,
// dying and playing again, bad messages, how many bytes a player gets a second; then a bad network (uneven delay,
// a 2 s freeze), a hidden tab and a silent page that the server drops. Run: npm run check-net
import { startServer } from '../server/index.js';
import { PATH } from '../src/protocol.js';
import { createMirror, receive, frame, outbox, resume } from '../src/online.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clock = () => performance.now() / 1000;

/**
 * A page: a socket, the copy of the room, and a 60-a-second loop that draws (here: moves the copy) and sends.
 * net = { lag, spread }: ms added each way, plus up to `spread` more at random, as a phone far away would have.
 * Messages still arrive in order (as over TCP); page.freezeUntil (a clock() time) holds them all back until then.
 */
function openPage(port, name, { lag = 0, spread = 0 } = {}) {
  const page = { mirror: createMirror(), control: { angle: null, boost: false }, bytes: 0, isOpen: false, isClosed: false, maxJump: 0, freezeUntil: 0, isHidden: false };
  const inOrder = () => {
    let lastAt = 0;
    return (fn) => {
      const now = clock();
      if (!lag && !spread && now >= page.freezeUntil) return fn();
      lastAt = Math.max(lastAt, now + (lag + Math.random() * spread) / 1000, page.freezeUntil);
      setTimeout(fn, (lastAt - now) * 1000);
    };
  };
  const lateIn = inOrder();
  const lateOut = inOrder();
  page.socket = new WebSocket(`ws://127.0.0.1:${port}${PATH}`);
  page.socket.onopen = () => {
    page.isOpen = true;
    page.socket.send(JSON.stringify(['join', name]));
  };
  page.socket.onmessage = (e) => {
    page.bytes += e.data.length;
    lateIn(() => receive(page.mirror, JSON.parse(e.data), clock()));
  };
  page.socket.onclose = () => (page.isClosed = true);
  let last = clock();
  page.loop = setInterval(() => {
    const now = clock();
    if (page.isHidden) return (last = now); // a hidden tab runs no frames and sends nothing
    const you = page.mirror.you;
    const from = you?.alive ? { x: you.x, y: you.y } : null;
    frame(page.mirror, now, now - last, page.control);
    // how far the head moved beyond its own speed this frame: a jump the player would see
    if (from && you.alive) page.maxJump = Math.max(page.maxJump, Math.hypot(you.x - from.x, you.y - from.y) - 425 * (now - last));
    last = now;
    if (page.socket.readyState === 1) for (const msg of outbox(page.mirror, now, page.control)) lateOut(() => page.socket.readyState === 1 && page.socket.send(JSON.stringify(msg)));
  }, 1000 / 60);
  page.close = () => {
    clearInterval(page.loop);
    page.socket.close();
  };
  return page;
}

const until = async (test, ms = 3000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (test()) return true;
    await wait(20);
  }
  return false;
};
/** The largest distance from a point of `body` to the nearest point of `other`. */
const bodyGap = (body, other) => Math.max(...body.map((p) => Math.min(...other.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
/** Steers towards the middle of the arena now and then, so a test snake does not hit the wall. */


const towardsMiddle = (snake) => Math.atan2(-snake.y, -snake.x) + 0.6;
// px, from measured runs (25–300 ms each way, about 450 ms round trip): each turn reaches the server late by a
// different amount, so its path bends a little elsewhere, and the drawn head leads by the trip. Jumps stay small.
const SHAKY_STEER = 250; // 5 runs: 131–181
const SHAKY_ZIGZAG = 250; // 5 runs: 104–151 zig-zagging, 106–198 after a 2 s freeze

/**
 * Drives a page for `ms` in a zig-zag (a hard turn every `turnEvery` ms), playing again whenever a bot gets it.
 * Returns the most its drawn head was away from the server's, and how many of the samples (one each 0.1 s) were
 * compared (both alive, same life).
 */
async function zigzag(page, ms, isCounted = () => true, turnEvery = 100) {
  const realOf = () => room().world.snakes[page.mirror.you.id];
  let worstGap = 0;
  let samples = 0;
  for (let i = 0; i < ms / 100; i++) {
    const turn = Math.floor((i * 100) / turnEvery);
    if ((i * 100) % turnEvery === 0) page.control.angle = towardsMiddle(realOf()) + (turn % 2 ? 1.2 : -1.2);
    await wait(100);
    const r = realOf();
    if (!r.alive && page.socket.readyState === 1) page.socket.send(JSON.stringify(['again']));
    if (!isCounted() || !r.alive || !page.mirror.you.alive || page.mirror.you.life !== r.life) continue;
    samples++;
    worstGap = Math.max(worstGap, Math.hypot(page.mirror.you.x - r.x, page.mirror.you.y - r.y));
  }
  return { worstGap, samples };
}

const server = await startServer(0);
const room = () => server.lobby.rooms[0];
const serverSnake = (page) => room().world.snakes[page.mirror.you.id];

// join: the welcome brings the whole room
const a = openPage(server.port, 'Alpha');
check(await until(() => a.mirror.isReady), 'a page that joins gets the room');
check(a.mirror.world.snakes.length === 12 && serverSnake(a).isHuman && serverSnake(a).name === 'Alpha', 'the room has 12 snakes and one of them is the player, named');

// your own snake, the others and the food match the server
a.control.angle = towardsMiddle(serverSnake(a));
await wait(3000);
const you = a.mirror.you;
const real = serverSnake(a);
const headGap = Math.hypot(you.x - real.x, you.y - real.y);
console.log(`your head: ${headGap.toFixed(1)} px from the server's (round trip ${(a.mirror.rtt * 1000).toFixed(1)} ms)`);
check(headGap < 25, 'your drawn head stays within 25 px of the server\'s');
check(bodyGap(real.points, you.points) < 25, 'your drawn body follows the server\'s within 25 px');
let worst = 0;
let compared = 0;
for (const s of a.mirror.world.snakes) {
  const r = room().world.snakes[s.id];
  if (s === you || !s.alive || !r.alive || s.life !== (r.life ?? 0)) continue;
  compared++;
  worst = Math.max(worst, bodyGap(r.points.slice(12), s.points)); // the head end is drawn 0.1 s behind on purpose
}
console.log(`other bodies: worst point ${worst.toFixed(1)} px from the server's (${compared} snakes)`);
check(compared >= 5 && worst < 30, 'the other snakes\' bodies match the server\'s within 30 px');
const serverFood = [...room().feed.sent.keys()];
const pageFood = new Set(a.mirror.foodById.keys());
const missing = serverFood.filter((id) => !pageFood.has(id)).length;
check(Math.abs(serverFood.length - pageFood.size) <= 15 && missing <= 15, `the page has the same food as the server (${pageFood.size} vs ${serverFood.length}, missing ${missing}; the rest is the last 50 ms)`);

// turning: a new heading reaches the server and the snake turns there
// (a bot may get the snake meanwhile, and a new life starts with a new heading: then it plays again and tries again)
let isTurnSeen = false;
for (let tries = 0; tries < 3 && !isTurnSeen; tries++) {
  if (!real.alive) a.socket.send(JSON.stringify(['again']));
  await until(() => real.alive && a.mirror.you.alive && a.mirror.you.life === real.life);
  const life = real.life;
  const heading = real.angle + Math.PI / 2;
  a.control.angle = heading;
  await wait(1000);
  isTurnSeen = real.life === life && Math.abs(real.want - Math.round(heading * 1000) / 1000) < 1e-9;
}
check(isTurnSeen, 'a turn on the page reaches the snake on the server');
a.control.angle = towardsMiddle(real);

// a second player lands in the same room and sees the first one as a player
const b = openPage(server.port, 'Beta');
check(await until(() => b.mirror.isReady), 'a second page joins');
await wait(1200); // a leaderboard (with the names) comes once a second
check(server.lobby.rooms.length === 1 && b.mirror.names.get(a.mirror.you.id)?.name === 'Alpha' && b.mirror.names.get(a.mirror.you.id)?.isHuman, 'both players are in one room and see each other by name');

// bytes: what one player gets a second
const before = b.bytes;
await wait(2000);
const perSecond = (b.bytes - before) / 2;
console.log(`one player gets ${(perSecond / 1024).toFixed(1)} KB a second`);
check(perSecond < 25 * 1024, 'a player gets under 25 KB a second (fine on a phone)');

// dying and playing again: the death reaches the page at once, 'again' brings a new life
const bReal = serverSnake(b);
bReal.x = room().world.radius + 50; // the server pushes B into the wall
check(await until(() => !b.mirror.you.alive), 'a death on the server reaches the page');
b.socket.send(JSON.stringify(['again']));
check(await until(() => b.mirror.you.alive && bReal.alive), '"again" brings the player back');
await wait(500);
console.log(`after playing again: ${Math.hypot(b.mirror.you.x - bReal.x, b.mirror.you.y - bReal.y).toFixed(1)} px, alive ${b.mirror.you.alive}/${bReal.alive}, life ${b.mirror.you.life}/${bReal.life}`);
check(Math.hypot(b.mirror.you.x - bReal.x, b.mirror.you.y - bReal.y) < 25, 'after playing again, the drawn head is where the server has it');

// bad messages: junk is ignored; a huge message closes only that page
b.socket.send('not json');
b.socket.send(JSON.stringify(['in', 'left', 'yes']));
b.socket.send(JSON.stringify(['join', 'Twice']));
await wait(300);
check(bReal.alive && bReal.name === 'Beta' && room().world.snakes.filter((s) => s.isHuman).length === 2, 'junk, bad controls and a second join change nothing');
b.socket.send('x'.repeat(5000));
check(await until(() => b.isClosed), 'a huge message closes that page\'s connection');
const aBytes = a.bytes;
await wait(300);
check(a.bytes > aBytes, 'the other page keeps getting snapshots');

// a far player (80 ms each way, uneven): turning a lot, your snake stays smooth and close to the server's
{
  const far = openPage(server.port, 'Far', { lag: 80, spread: 20 });
  check(await until(() => far.mirror.isReady), 'a page with 160 ms round trip joins');
  const { worstGap, samples } = await zigzag(far, 4000);
  console.log(`far player: round trip ${(far.mirror.rtt * 1000).toFixed(0)} ms, head at most ${worstGap.toFixed(1)} px from the server's (${samples} of 40 samples), biggest jump ${far.maxJump.toFixed(1)} px`);
  check(samples >= 20 && worstGap < 60, "with 160 ms round trip the drawn head stays within 60 px of the server's (it leads by the trip)");
  check(far.maxJump < 6, 'and it never jumps (under 6 px beyond its own speed in a frame)');
  far.close();
  await wait(200);
}

// a bad network: 25 to 300 ms each way, changing all the time
{
  const shaky = openPage(server.port, 'Shaky', { lag: 25, spread: 275 });
  check(await until(() => shaky.mirror.isReady), 'a page on a shaky network joins');
  await wait(2500); // round trip measured
  const steer = await zigzag(shaky, 6000, () => true, 500); // a turn each 0.5 s, as a player steers
  console.log(`shaky network: round trip ${(shaky.mirror.rtt * 1000).toFixed(0)} ms; a turn each 0.5 s: head at most ${steer.worstGap.toFixed(1)} px from the server's (${steer.samples} of 60 samples)`);
  check(steer.samples >= 30 && steer.worstGap < SHAKY_STEER, `steering normally on a shaky network, the drawn head stays within ${SHAKY_STEER} px of the server's`);
  const { worstGap, samples } = await zigzag(shaky, 6000); // a hard turn each 0.1 s: the worst case
  console.log(`a turn each 0.1 s: head at most ${worstGap.toFixed(1)} px from the server's (${samples} of 60 samples), biggest jump ${shaky.maxJump.toFixed(1)} px`);
  check(samples >= 30 && worstGap < SHAKY_ZIGZAG, `zig-zagging hard on a shaky network, within ${SHAKY_ZIGZAG} px`);
  check(shaky.maxJump < 20, 'and it barely jumps (under 20 px beyond its own speed in a frame)');

  // the network stops for 2 s and then everything comes at once
  shaky.maxJump = 0;
  shaky.freezeUntil = clock() + 2;
  await zigzag(shaky, 2000);
  const after = await zigzag(shaky, 2500, () => clock() > shaky.freezeUntil + 0.5);
  console.log(`after a 2 s freeze: head at most ${after.worstGap.toFixed(1)} px from the server's (${after.samples} samples), biggest jump ${shaky.maxJump.toFixed(1)} px`);
  check(!shaky.isClosed && after.samples >= 5 && after.worstGap < SHAKY_ZIGZAG, 'after a 2 s freeze the page carries on and is back near the server\'s head');
  shaky.close();
  await wait(200);
}

// a hidden tab: no frames for 3 s while messages keep coming; shown again, the snake is where the server has it
{
  const tab = openPage(server.port, 'Tab');
  check(await until(() => tab.mirror.isReady), 'a page that will be hidden joins');
  const tabReal = () => room().world.snakes[tab.mirror.you.id];
  let gap = Infinity;
  let tries = 0;
  // a bot may get the hidden snake (it cannot steer): try again, up to 5 times, until one survives the 3 s
  while (tries++ < 5) {
    if (!tabReal().alive) tab.socket.send(JSON.stringify(['again']));
    await until(() => tabReal().alive && tab.mirror.you.alive && tab.mirror.you.life === tabReal().life);
    tab.control.angle = towardsMiddle(tabReal());
    await wait(500);
    tab.isHidden = true;
    await wait(3000);
    resume(tab.mirror);
    tab.isHidden = false;
    const r = tabReal();
    if (!r.alive || tab.mirror.you.life !== r.life) continue;
    gap = Math.hypot(tab.mirror.you.x - r.x, tab.mirror.you.y - r.y);
    break;
  }
  console.log(`hidden 3 s: shown again ${gap.toFixed(1)} px from the server's head (try ${tries})`);
  check(gap < 25, 'a tab shown again puts your snake where the server has it');
  check(tab.mirror.later.length === 0, 'and the effects that piled up while hidden are dropped');
  tab.close();
  await wait(200);
}

// leaving: the slot is a bot again at once; the last player gone closes the room
check(await until(() => !room().world.snakes[bReal.id].isHuman), 'a page that leaves gives its slot back to a bot');
a.close();
check(await until(() => server.lobby.rooms.length === 0), 'the room closes when its last player leaves');

b.close();
await server.close();

// a silent page (hidden tab, locked phone, dead network) is dropped and its slot goes back to a bot
{
  const quick = await startServer(0, { silentLimit: 1 });
  const quiet = openPage(quick.port, 'Quiet');
  check(await until(() => quiet.mirror.isReady), 'a page joins a server that drops silent pages after 1 s');
  const id = quiet.mirror.you.id;
  quiet.isHidden = true;
  check(await until(() => quiet.isClosed, 4000), 'a page that says nothing is dropped');
  const slot = quick.lobby.rooms[0]?.world.snakes[id];
  check(!slot || !slot.isHuman, 'and its slot is a bot again');
  quiet.close();
  await quick.close();
}

// the cap: with every allowed room full, a new page is told 'full' and its link closes (it then plays offline)
{
  const small = await startServer(0, { maxRooms: 1 });
  const crowd = Array.from({ length: 12 }, (_, i) => openPage(small.port, `C${i}`));
  check(await until(() => crowd.every((p) => p.mirror.isReady)), '12 pages fill a server capped at one room');
  const late = new WebSocket(`ws://127.0.0.1:${small.port}${PATH}`);
  let answer = null;
  let isLateClosed = false;
  late.onopen = () => late.send(JSON.stringify(['join', 'Late']));
  late.onmessage = (e) => (answer ??= JSON.parse(e.data)[0]);
  late.onclose = () => (isLateClosed = true);
  check(await until(() => isLateClosed) && answer === 'full', 'the 13th page hears "full" and its link closes');
  for (const p of crowd) p.close();
  await small.close();
}
process.exit(failed ? 1 : 0);
