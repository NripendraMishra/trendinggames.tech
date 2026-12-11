// Starts the 2 Player online server: node server/main.js [port]   (default 8791). Its own file because PM2 runs a
// script inside its own wrapper, so a "was I run directly?" check in index.js never sees itself as the main script.
import { startServer } from './index.js';
import { PATH } from '../src/protocol.js';

const { port } = await startServer(Number(process.argv[2]) || 8791);
console.log(`midnight wicket server on 127.0.0.1:${port}${PATH}`);
