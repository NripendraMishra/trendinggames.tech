// Starts the online server: node server/main.js [port]. A file of its own because PM2 runs a script inside its own
// wrapper, so index.js could not tell whether it was started or imported.
import { startServer } from './index.js';
import { PATH } from '../src/protocol.js';

const PORT = 8792; // 8790 and 8791 are Soul Serpent's and Midnight Wicket's
const { port } = await startServer(Number(process.argv[2]) || PORT);
console.log(`boxyard brawl server on 127.0.0.1:${port}${PATH}`);
