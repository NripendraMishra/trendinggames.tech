// Starts the server: node server/main.js [port]. A file of its own because PM2 wraps the script it starts.
import { DEV_PORT, PATH } from '../src/protocol.js';
import { startServer } from './index.js';

const { port } = await startServer(Number(process.argv[2]) || DEV_PORT);
console.log(`cricket duel server on 127.0.0.1:${port}${PATH}`);
