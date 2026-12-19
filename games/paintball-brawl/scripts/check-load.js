// npm run check-load [rooms ...]: how many matches at once can the server carry? Pages that only run about and shoot fill
// friends' rooms on a real server; its processor time, memory and lateness are read. On the machine it runs on!
import { fork } from 'node:child_process';
import WebSocket from 'ws';
import { PATH, SEATS } from '../src/protocol.js';

const WARM_UP = 5000; // milliseconds, the bots spread out
const MEASURED = 10000;
const STEPS = 60; // a second
const counts = process.argv.slice(2).map(Number);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function openPage(port, pings) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${PATH}`);
  const page = { socket, code: null, bytes: 0, say: (...message) => socket.send(JSON.stringify(message)) };
  socket.on('message', (data) => {
    page.bytes += data.length;
    const [, type] = /^\["(\w+)"/.exec(data.subarray(0, 12).toString());
    if (type === 's') return;
    const fields = JSON.parse(String(data));
    if (type === 'room') [, , , page.code] = fields;
    if (type === 'pong') pings.push(performance.now() - fields[1]);
  });
  await new Promise((done, fail) => { socket.once('open', done).once('error', fail); });
  return page;
}

/** Sends what a real page sends: two inputs, thirty times a second, and a ping now and then. */
function keepPlaying(page) {
  let number = 1;
  const turn = Math.random() * 6;
  const inputs = setInterval(() => {
    const yaw = Math.round(Math.sin(number / 200 + turn) * 3000);
    const row = [10, 0, 6, yaw, 0, 0, 100, 0];
    page.say('play', number, row, row);
    number += 2;
  }, 1000 / 30);
  const pings = setInterval(() => page.say('ping', performance.now()), 500);
  return [inputs, pings];
}

const ask = (server) => new Promise((done) => { server.once('message', done); server.send('?'); });

async function measure(rooms, playersInRoom) {
  const server = fork(new URL('./load-server.js', import.meta.url));
  const { port } = await new Promise((done) => { server.once('message', done); });
  const pings = [];
  const pages = [];
  for (let i = 0; i < rooms; i++) {
    const host = await openPage(port, pings);
    host.say('create', 'Host');
    while (!host.code) await wait(5);
    const friends = await Promise.all(Array.from({ length: playersInRoom - 1 }, () => openPage(port, pings)));
    friends.forEach((friend) => friend.say('join', host.code, 'Friend'));
    pages.push(host, ...friends);
    host.isHost = true;
  }
  await wait(300);
  pages.filter(({ isHost }) => isHost).forEach((host) => host.say('start'));
  const timers = pages.flatMap(keepPlaying);
  await wait(WARM_UP);
  const before = await ask(server);
  const startedAt = performance.now();
  pings.length = 0;
  pages.forEach((page) => { page.bytes = 0; });
  await wait(MEASURED);
  const after = await ask(server);
  const seconds = (performance.now() - startedAt) / 1000;
  timers.forEach(clearInterval);
  server.kill();
  pages.forEach(({ socket }) => socket.terminate());
  pings.sort((a, b) => a - b);
  const pace = after.matches.map((steps, i) => (steps - before.matches[i]) / seconds / STEPS);
  return {
    rooms, players: pages.length, 'core %': Math.round((after.cpu - before.cpu) / seconds / 10), 'MB': Math.round(after.memory),
    'speed %': Math.round(Math.min(...pace) * 100), 'late ms (99%)': Math.round(after.late), 'ping ms (95%)': Math.round(pings[Math.floor(pings.length * 0.95)]),
    'KB/s out': Math.round(pages.reduce((sum, { bytes }) => sum + bytes, 0) / seconds / 1000),
  };
}

const rows = [];
for (const rooms of counts.length ? counts : [5, 10, 20]) {
  for (const playersInRoom of [1, SEATS]) rows.push(await measure(rooms, playersInRoom));
}
console.table(rows);
