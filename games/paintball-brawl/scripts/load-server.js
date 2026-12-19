// The server as a process of its own for check-load.js: says its port, then for each question what it has used so far.
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { startServer } from '../server/index.js';

const delay = monitorEventLoopDelay({ resolution: 5 });
const { port, lobby } = await startServer(0, { maxRooms: 1000, maxPages: 5000 });
delay.enable();
process.on('message', () => {
  const { user, system } = process.cpuUsage();
  const matches = [...lobby.rooms.values()].filter(({ bout }) => bout).map(({ bout }) => bout.steps);
  process.send({ cpu: (user + system) / 1000, memory: process.memoryUsage().rss / 1e6, late: delay.percentile(99) / 1e6, matches });
  delay.reset();
});
process.send({ port });
