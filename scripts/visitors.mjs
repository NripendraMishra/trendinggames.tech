// Shows how many people and how many bots came to the live site, from the server's own log. Only reads.
// Usage:
//   node scripts/visitors.mjs                # today (India time)
//   node scripts/visitors.mjs 2026-12-26     # one day
//   node scripts/visitors.mjs --days 7       # one line per day
//
// The server keeps about 14 days; this site has had its own log only since 25 Dec 2026, 17:30.
import dns from 'node:dns/promises';
import { execFile } from 'node:child_process';
import { isIP } from 'node:net';
import { promisify } from 'node:util';
import { GAME_INFO } from './game-info.mjs';
import { botName, describeVisit, groupVisits, istDay, istTime, parseLine, sortVisits } from './visitor-rules.mjs';

const HOST = 'trendinggames.tech';
const LOG_FILES = '/var/log/nginx/trendinggames.access.log*';
const LOG_START = '---LOG---';
const DAY_MS = 24 * 60 * 60 * 1000;
const GAME_SLUGS = Object.keys(GAME_INFO);

// The user's own visits must not count: every address that logged in to the server is theirs.
const READ_LOG = [
  'hostname -I',
  "zgrep -hs 'Accepted ' /var/log/auth.log* | grep -oE 'from [^ ]+' | cut -d' ' -f2 | sort -u",
  `echo '${LOG_START}'`,
  `zcat -f ${LOG_FILES}`,
].join('; ');

async function runOnServer(command) {
  // Log in by address: that is the name the server's key is saved under on this computer.
  const [address] = await dns.resolve4(HOST);
  const { stdout } = await promisify(execFile)(
    'ssh', ['-C', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', `root@${address}`, command],
    { maxBuffer: 1024 ** 3 },
  );
  return stdout;
}

async function readLog() {
  const [addresses, log] = (await runOnServer(READ_LOG)).split(`${LOG_START}\n`);
  if (!log) throw new Error('Server par log khali mila.');
  return { ownAddresses: new Set(addresses.split(/\s+/).filter(Boolean)), lines: log.split('\n') };
}

// Asked on the server, because the home router answers every such question with the question itself.
// Returns address -> host name, '' when it has none, null when no answer came in time.
async function lookUpHosts(addresses) {
  const safe = addresses.filter((address) => isIP(address));
  if (!safe.length) return new Map();
  const lookUp = 'name=$(timeout 10 getent hosts "$1"); [ $? = 124 ] && name="$1 ?"; echo "${name:-$1}"';
  const output = await runOnServer(`printf '%s\\n' ${safe.join(' ')} | xargs -P 20 -I{} sh -c '${lookUp}' sh {}`);
  return new Map(output.trim().split('\n').map((line) => {
    const [address, host = ''] = line.trim().split(/\s+/);
    return [address, host === '?' ? null : host];
  }));
}

function readArguments(args) {
  if (args[0] === '--days') {
    const count = Number(args[1]);
    if (!Number.isInteger(count) || count < 1) throw new Error('Aise likho: --days 7');
    return Array.from({ length: count }, (_, i) => istDay(new Date(Date.now() - (count - 1 - i) * DAY_MS)));
  }
  const day = args[0] ?? istDay(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Tareekh aise likho: 2026-12-26');
  return [day];
}

const gameName = (slug) => slug.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
const pageName = (path) => (path === '/' ? 'homepage' : path);

function countBy(items, keyOf) {
  const counts = new Map();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

function printVisits(title, visits) {
  console.log(`\n${title}: ${visits.length}`);
  for (const visit of visits) {
    const { from, minutes, device, source, games, otherPages } = describeVisit(visit, GAME_SLUGS);
    const opened = [...games.map(gameName), ...otherPages.map(pageName)].join(', ');
    const stay = minutes ? `kam se kam ${minutes} min` : '1 min se kam';
    console.log(`  ${istTime(from)}  ${stay.padEnd(18)} ${device.padEnd(12)} ${source.padEnd(12)} ${opened}`);
  }
}

function printDay(day, { people, unsure, bots }) {
  console.log(`\n=== ${day} (India time) ===`);
  printVisits('ASLI LOG', people);
  printVisits('PAKKA NAHI', unsure);

  const games = countBy(people.flatMap((visit) => describeVisit(visit, GAME_SLUGS).games), (slug) => slug);
  console.log('\nASLI LOGON NE KHOLE GAME');
  for (const [slug, count] of games) console.log(`  ${String(count).padStart(3)}  ${gameName(slug)}`);

  const requests = bots.reduce((sum, { visit }) => sum + visit.requests.length, 0);
  console.log(`\nBOTS: ${bots.length} address, ${requests} requests`);
  for (const [name, count] of countBy(bots, (bot) => bot.name)) console.log(`  ${String(count).padStart(3)}  ${name}`);
}

function printTable(days, resultOf) {
  console.log('\nDin          Asli log  Pakka nahi  Bots');
  for (const day of days) {
    const { people, unsure, bots } = resultOf(day);
    console.log(`${day}  ${String(people.length).padStart(8)}  ${String(unsure.length).padStart(10)}  ${String(bots.length).padStart(4)}`);
  }
}

async function main() {
  const days = readArguments(process.argv.slice(2));
  const { ownAddresses, lines } = await readLog();
  const requests = lines.map(parseLine).filter(Boolean);
  const logStart = requests.reduce((first, { time }) => (time < first ? time : first), new Date());

  const visits = groupVisits(requests.filter((request) => !ownAddresses.has(request.address)))
    .filter((visit) => days.includes(visit.day));
  const unnamed = visits.filter((visit) => !botName(visit)).map((visit) => visit.address);
  const hosts = await lookUpHosts([...new Set(unnamed)]);
  const resultOf = (day) => sortVisits(visits.filter((visit) => visit.day === day), (address) => hosts.get(address));

  if (days.length === 1) printDay(days[0], resultOf(days[0]));
  else printTable(days, resultOf);
  const failed = [...hosts.values()].filter((host) => host === null).length;
  if (failed) console.log(`\nDhyan do: ${failed} address ka naam nahi mila, isliye wo "pakka nahi" mein hain. Thodi der baad phir chalao.`);
  if (days[0] <= istDay(logStart)) {
    console.log(`\nDhyan do: log ${istDay(logStart)} ${istTime(logStart)} se shuru hota hai, usse pehle ki ginti isme nahi hai.`);
  }
}

main().catch((err) => {
  console.error(`✖ ${err.message}`);
  process.exit(1);
});
