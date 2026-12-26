// Plays many games on several processors at once.
import { Worker } from 'node:worker_threads';

/** url: of the script whose workers get a part of the games as workerData and post their results. Returns the results in the order of the games. */
export async function playAll(url, games, count = 6) {
  const parts = Array.from({ length: count }, (_, i) => games.filter((_, k) => k % count === i));
  const played = await Promise.all(parts.map((part) => new Promise((resolve, reject) => {
    new Worker(new URL(url), { workerData: part }).on('message', resolve).on('error', reject);
  })));
  return games.map((_, k) => played[k % count][Math.floor(k / count)]);
}
