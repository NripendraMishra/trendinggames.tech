// Checks the online play end to end on this machine: a real server (any free port) and real WebSocket pages, each
// running the page's copy of the room (src/online.js) 60 times a second. Compares the copy with the server's own
// world: your head and body, the other snakes' bodies, the food; then turning, two players in one room, leaving,
// dying and playing again, bad messages and how many bytes a player gets a second. Run: npm run check-net
import { startServer } from '../server/index.js';
import { PATH } from '../src/protocol.js';
import { createMirror, receive, frame, outbox } from '../src/online.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clock = () => performance.now() / 1000;

/** A page: a socket, the copy of the room, and a 60-a-second loop that draws (here: moves the copy) and sends. */
function openPage(port, name, lag = 0) {
  const page = { mirror: createMirror(), control: { angle: null, boost: false }, bytes: 0, isOpen: false, isClosed: false, maxJump: 0 };
  // lag: ms added each way (plus up to a quarter of it at random), as a phone far from the server would have
  const late = (fn) => (lag ? setTimeout(fn, lag + Math.random() * lag * 0.25) : fn());
  page.socket = new WebSocket(`ws://127.0.0.1:${port}${PATH}`);
  page.socket.onopen = () => {
    page.isOpen = true;
    page.socket.send(JSON.stringify(['join', name]));
  };
  page.socket.onmessage = (e) => {
    page.bytes += e.data.length;
    late(() => receive(page.mirror, JSON.parse(e.data), clock()));
  };
  page.socket.onclose = () => (page.isClosed = true);
  let last = clock();
  page.loop = setInterval(() => {
    const now = clock();
    const you = page.mirror.you;
    const from = you?.alive ? { x: you.x, y: you.y } : null;
    frame(page.mirror, now, now - last, page.control);
    // how far the head moved beyond its own speed this frame: a jump the player would see
    if (from && you.alive) page.maxJump = Math.max(page.maxJump, Math.hypot(you.x - from.x, you.y - from.y) - 425 * (now - last));
    last = now;
    if (page.socket.readyState === 1) for (const msg of outbox(page.mirror, now, page.control)) late(() => page.socket.readyState === 1 && page.socket.send(JSON.stringify(msg)));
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
const heading = real.angle + Math.PI / 2;
a.control.angle = heading;
await wait(1000);
check(Math.abs(real.want - Math.round(heading * 1000) / 1000) < 1e-9, 'a turn on the page reaches the snake on the server');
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
  const far = openPage(server.port, 'Far', 80);
  check(await until(() => far.mirror.isReady), 'a page with 160 ms round trip joins');
  const farReal = () => room().world.snakes[far.mirror.you.id];
  let worstGap = 0;
  for (let i = 0; i < 40; i++) {
    far.control.angle = towardsMiddle(farReal()) + (i % 2 ? 1.2 : -1.2); // a hard zig-zag every 0.1 s
    await wait(100);
    const r = farReal();
    if (r.alive && far.mirror.you.alive && far.mirror.you.life === r.life) worstGap = Math.max(worstGap, Math.hypot(far.mirror.you.x - r.x, far.mirror.you.y - r.y));
  }
  console.log(`far player: round trip ${(far.mirror.rtt * 1000).toFixed(0)} ms, head at most ${worstGap.toFixed(1)} px from the server's, biggest jump ${far.maxJump.toFixed(1)} px`);
  check(worstGap < 60, "with 160 ms round trip the drawn head stays within 60 px of the server's (it leads by the trip)");
  check(far.maxJump < 6, 'and it never jumps (under 6 px beyond its own speed in a frame)');
  far.close();
  await wait(200);
}

// leaving: the slot is a bot again at once; the last player gone closes the room
check(await until(() => !room().world.snakes[bReal.id].isHuman), 'a page that leaves gives its slot back to a bot');
a.close();
check(await until(() => server.lobby.rooms.length === 0), 'the room closes when its last player leaves');

b.close();
await server.close();
process.exit(failed ? 1 : 0);
