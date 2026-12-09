// How many players one server process carries. The server runs in its own process (so its CPU and memory are its
// own) and reports them once a second; this process opens fake players that behave like busy pages: controls every
// 50 ms (the most a page sends), a ping every 2 s, 'again' after each death. Steps up through PHASES and prints, for
// each, the server's CPU (share of one core), memory, how late its clock ran, and how evenly snapshots arrived.
// Run: npm run load-test   (takes about a minute and a half)
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { PATH } from '../src/protocol.js';

const PHASES = [60, 120, 240, 360]; // players at once
const PHASE_TIME = 15000; // ms each phase is measured, after SETTLE
const SETTLE = 3000; // ms for the new players to join before measuring
const SEND_EVERY = 50; // ms between a fake player's controls
const SNAPSHOT_GAP = 50; // ms the server means between two snapshots

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (x) => `${(x * 100).toFixed(0)}%`;

if (process.argv[2] === 'server') runServer();
else await runTest();

/** The child: the real server, plus a report of its own load once a second. */
async function runServer() {
  const { startServer } = await import('../server/index.js');
  const server = await startServer(0);
  const lag = monitorEventLoopDelay({ resolution: 10 });
  lag.enable();
  let cpu = process.cpuUsage();
  let at = performance.now();
  setInterval(() => {
    const used = process.cpuUsage(cpu);
    const now = performance.now();
    const rooms = server.lobby.rooms;
    process.send({
      cpu: (used.user + used.system) / 1000 / (now - at), // share of one core
      rss: process.memoryUsage().rss,
      lagMax: lag.max / 1e6, // ms the clock's ticks ran late, at worst
      rooms: rooms.length,
      humans: rooms.reduce((n, r) => n + r.world.snakes.filter((s) => s.isHuman).length, 0),
    });
    lag.reset();
    cpu = process.cpuUsage();
    at = now;
  }, 1000);
  process.send({ port: server.port });
}

async function runTest() {
  const child = fork(fileURLToPath(import.meta.url), ['server']);
  const reports = [];
  const port = await new Promise((resolve) => {
    child.on('message', (m) => (m.port ? resolve(m.port) : reports.push(m)));
  });
  const players = [];
  console.log('players  rooms  server CPU (1 core)  memory   clock late (worst)  snapshot gap p50 / p99 / worst  KB/s a player');
  for (const count of PHASES) {
    while (players.length < count) players.push(openPlayer(port, players.length));
    await wait(SETTLE);
    for (const p of players) Object.assign(p, { gaps: [], bytes: 0 });
    reports.length = 0;
    await wait(PHASE_TIME);
    const gaps = players.flatMap((p) => p.gaps).sort((a, b) => a - b);
    const at = (q) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * q))] ?? NaN;
    const avg = (key) => reports.reduce((s, r) => s + r[key], 0) / reports.length;
    const most = (key) => Math.max(...reports.map((r) => r[key]));
    const last = reports.at(-1);
    const kb = players.reduce((s, p) => s + p.bytes, 0) / players.length / (PHASE_TIME / 1000) / 1024;
    console.log(
      `${String(count).padStart(7)}  ${String(last.rooms).padStart(5)}  ${pct(avg('cpu'))} avg, ${pct(most('cpu'))} most`.padEnd(46) +
        `${(last.rss / 1048576).toFixed(0)} MB`.padEnd(9) +
        `${most('lagMax').toFixed(1)} ms`.padEnd(20) +
        `${at(0.5).toFixed(0)} / ${at(0.99).toFixed(0)} / ${gaps.at(-1).toFixed(0)} ms (want ${SNAPSHOT_GAP})`.padEnd(32) +
        `${kb.toFixed(1)}`,
    );
    if (last.humans !== count) console.log(`  (only ${last.humans} of ${count} players are in a room)`);
  }
  for (const p of players) p.close();
  child.kill();
  process.exit(0);
}

/** A fake busy player. It reads only the start of each message (a real page's own work is not the server's). */
function openPlayer(port, i) {
  const p = { gaps: [], bytes: 0, lastSnapshot: 0 };
  const socket = new WebSocket(`ws://127.0.0.1:${port}${PATH}`);
  let angle = Math.random() * Math.PI * 2;
  let timer = null;
  let tick = 0;
  socket.onopen = () => {
    socket.send(JSON.stringify(['join', `Load${i}`]));
    timer = setInterval(() => {
      tick++;
      if (tick % 10 === 0) angle += (Math.random() - 0.5) * 2; // a new way every half second
      socket.send(JSON.stringify(['in', Math.round(angle * 1000) / 1000, Math.random() < 0.1 ? 1 : 0]));
      if (tick % 40 === 0) socket.send(JSON.stringify(['ping', performance.now() / 1000]));
      if (tick % 20 === 0) socket.send(JSON.stringify(['again'])); // ignored while alive
    }, SEND_EVERY);
  };
  socket.onmessage = (e) => {
    p.bytes += e.data.length;
    if (!e.data.startsWith('["s"')) return;
    const now = performance.now();
    if (p.lastSnapshot) p.gaps.push(now - p.lastSnapshot);
    p.lastSnapshot = now;
  };
  p.close = () => {
    clearInterval(timer);
    socket.close();
  };
  return p;
}
