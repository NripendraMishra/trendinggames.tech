// Starts the online server: node server/main.js [port]. A file of its own because PM2 runs a script inside its own
// wrapper, so index.js could not tell whether it was started or imported.
import { startServer } from './index.js';
import { PATH } from '../src/protocol.js';

const PORT = 8793; // 8790 to 8792 are Soul Serpent's, Midnight Wicket's and Boxyard Brawl's
const { port } = await startServer(Number(process.argv[2]) || PORT);
console.log(`paintball brawl server on 127.0.0.1:${port}${PATH}`);
