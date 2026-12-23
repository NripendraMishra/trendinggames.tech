// npm run check-load [rooms ...]: how many matches at once can the server carry? Pages that never stop to think fill friends' rooms on a real
// server; its processor time, memory and lateness are read. People are slower, so this is the worst case. On the machine it runs on!
import { fork } from 'node:child_process';
import WebSocket from 'ws';
import { LINES, STYLES } from '../src/bowling.js';
import { PATH } from '../src/protocol.js';
import { FEET, SHOTS } from '../src/shots.js';

const WARM_UP = 6000; // milliseconds: past the toss
const MEASURED = 12000;
const TURN = 1000; // so often a page tries whatever could be its turn; the server does not hear what is not
const counts = process.argv.slice(2).map(Number);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const one = (list) => list[Math.floor(Math.random() * list.length)];

async function openPage(port, pings) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${PATH}`);
  const page = { socket, code: null, style: 'fast', pingedAt: 0, say: (...message) => socket.readyState === socket.OPEN && socket.send(JSON.stringify(message)) };
  socket.on('message', (data) => {
    const [type, value] = JSON.parse(String(data));
    if (type === 'waiting') page.code = value;
    if (type === 'over') page.style = value;
    if (type === 'pong') pings.push(performance.now() - page.pingedAt);
    if (type === 'ball') setTimeout(() => page.say('swing', value, [Math.floor(Math.random() * SHOTS.length), one(FEET), Math.random()], true), 1500);
  });
  await new Promise((done, fail) => { socket.once('open', done).once('error', fail); });
  return page;
}

function keepPlaying(page) {
  return setInterval(() => {
    page.say('toss', 'bat');
    page.say('over', one(Object.keys(STYLES)), 'balanced');
    page.say('ball', one(Object.keys(LINES)), 'good', one(STYLES[page.style].moves), 'normal', 0.5);
    page.say('again');
    page.pingedAt = performance.now();
    page.say('ping');
  }, TURN * (0.9 + Math.random() * 0.2));
}

const ask = (server) => new Promise((done) => { server.once('message', done); server.send('?'); });

async function measure(rooms) {
  const server = fork(new URL('./load-server.js', import.meta.url));
  const { port } = await new Promise((done) => { server.once('message', done); });
  const pings = [];
  const pages = [];
  const timers = [];
  for (let i = 0; i < rooms; i++) {
    const host = await openPage(port, pings);
    host.say('create', 5);
    while (!host.code) await wait(1);
    const friend = await openPage(port, pings);
    friend.say('join', host.code);
    pages.push(host, friend);
    timers.push(keepPlaying(host), keepPlaying(friend));
  }
  await wait(WARM_UP);
  const before = await ask(server);
  const startedAt = performance.now();
  pings.length = 0;
  await wait(MEASURED);
  const after = await ask(server);
  const seconds = (performance.now() - startedAt) / 1000;
  timers.forEach(clearInterval);
  server.kill();
  pages.forEach(({ socket }) => socket.terminate());
  pings.sort((a, b) => a - b);
  return {
    rooms, 'still open': after.rooms, players: pages.length, 'balls/s': Math.round((after.balls - before.balls) / seconds * 10) / 10,
    'core %': Math.round((after.cpu - before.cpu) / seconds / 10), MB: Math.round(after.memory),
    'late ms (99%)': Math.round(after.late), 'late ms (most)': Math.round(after.latest), 'ping ms (95%)': Math.round(pings[Math.floor(pings.length * 0.95)]),
  };
}

const rows = [];
for (const rooms of counts.length ? counts : [100, 250, 500]) rows.push(await measure(rooms));
console.table(rows);
