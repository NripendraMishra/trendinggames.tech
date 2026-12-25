// Decides which visitors in the nginx log are people and which are bots. Rules only: no network, no printing.
// One address counts as one visitor per day (India time).

const SITE_URL = /^https?:\/\/(www\.)?trendinggames\.tech/;
const LOG_LINE = /^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d+) \d+ "([^"]*)" "([^"]*)"/;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

// Bots that name themselves; the first match wins, so the last line catches the rest.
const NAMED_BOTS = [
  ['Google AdSense', /Mediapartners|AdsBot/i],
  ['Google', /Googlebot|Google-|GoogleOther/i],
  ['Bing', /bingbot|BingPreview/i],
  ['Facebook', /facebookexternalhit|meta-external|meta-webindexer/i],
  ['Yandex', /Yandex/i],
  ['AI bots', /GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|PerplexityBot|ExaSearchBot|Bytespider|Amazonbot/i],
  ['Baaki naam wale', /bot|crawl|spider|curl|wget|python|^node|axios|Go-http|WordPress|Jetpack|Headless|Lighthouse|site-check|survey|logcheck|^-$|^Mozilla\/5\.0$/i],
];
const HIDDEN_BOT = 'Chhupe hue (aam browser bante hain)';

// People do not browse from rented servers.
const SERVER_HOST = /amazonaws|googleusercontent|googlebot|google\.com$|hwclouds|dataprovider|scoutjet|linode|contabo|ovh|\.ip-\d+-\d+-\d+\.(eu|net)$|your-server\.de|datacenter/i;
// Google's data saver carries real phone users, and its name must not look like a Google server.
const PHONE_PROXY_HOST = /^(google-proxy|cache\.google\.com)/i;

const DEVICES = [
  ['iPhone/iPad', /iPhone|iPad/],
  ['Android', /Android/],
  ['Windows', /Windows/],
  ['Mac', /Macintosh/],
  ['Chromebook', /CrOS/],
  ['Linux', /Linux/],
];

const toIst = (date) => new Date(date.getTime() + IST_OFFSET_MS).toISOString();
export const istDay = (date) => toIst(date).slice(0, 10);
export const istTime = (date) => toIst(date).slice(11, 16);

export function parseLine(line) {
  const match = LOG_LINE.exec(line);
  if (!match) return null;
  const [, address, stamp, , url, status, referrer, userAgent] = match;
  // "25/Dec/2026:16:34:18 +0000" -> "25 Dec 2026 16:34:18 +0000"
  const time = new Date(stamp.replace(/\//g, ' ').replace(':', ' '));
  return { address, time, url, path: url.split('?')[0], status, referrer, userAgent };
}

// All requests of one address on one day become one visit, in the order they were made.
export function groupVisits(requests) {
  const visits = new Map();
  for (const request of [...requests].sort((a, b) => a.time - b.time)) {
    const day = istDay(request.time);
    const key = `${day} ${request.address}`;
    if (!visits.has(key)) visits.set(key, { day, address: request.address, requests: [] });
    visits.get(key).requests.push(request);
  }
  return [...visits.values()];
}

const isPage = (request) => request.path.endsWith('/') && request.status < 400;
const pagesOf = (visit) => [...new Set(visit.requests.filter(isPage).map((request) => request.path))];
const lengthMs = (visit) => visit.requests.at(-1).time - visit.requests[0].time;

function namedBot(visit) {
  for (const { userAgent } of visit.requests) {
    const found = NAMED_BOTS.find(([, pattern]) => pattern.test(userAgent));
    if (found) return found[0];
  }
  return null;
}

// A browser also fetches the page's scripts and pictures; most hidden bots take the bare page, or its icon at most.
function loadedLikeBrowser(visit) {
  const files = visit.requests.filter(({ referrer, path }) => SITE_URL.test(referrer) && !/\/$|^\/favicon/.test(path));
  return files.length >= 2;
}

function searchedWholeSite(visit) {
  const missing = visit.requests.filter((request) => request.status === '404').length;
  const lookedForSource = visit.requests.some((request) => request.path.endsWith('.map'));
  const pagesPerMinute = pagesOf(visit).length / Math.max(1, lengthMs(visit) / MINUTE_MS);
  return missing > 8 || lookedForSource || pagesPerMinute > 10;
}

// Name of the bot behind a visit as far as the log alone can tell, or null.
export function botName(visit) {
  const name = namedBot(visit);
  if (name) return name;
  return loadedLikeBrowser(visit) && !searchedWholeSite(visit) ? null : HIDDEN_BOT;
}

const isServerHost = (host) => SERVER_HOST.test(host) && !PHONE_PROXY_HOST.test(host);

// Two addresses that open the same page within a minute and then do nothing look like one bot, but could be friends.
function hasTwin(visit, others) {
  const isShort = (one) => lengthMs(one) < MINUTE_MS;
  const [firstPage] = pagesOf(visit);
  return isShort(visit) && others.some((other) => other !== visit && other.day === visit.day && isShort(other)
    && pagesOf(other)[0] === firstPage
    && Math.abs(other.requests[0].time - visit.requests[0].time) < MINUTE_MS);
}

// hostOf: address -> host name, '' when it has none, null when the look-up failed.
// Returns { people, unsure, bots: [{ visit, name }] }.
export function sortVisits(visits, hostOf) {
  const bots = [];
  const candidates = [];
  for (const visit of visits) {
    const name = botName(visit) ?? (isServerHost(hostOf(visit.address) ?? '') ? HIDDEN_BOT : null);
    if (name) bots.push({ visit, name });
    else candidates.push(visit);
  }
  const unsure = candidates.filter((visit) => hostOf(visit.address) === null || hasTwin(visit, candidates));
  return { people: candidates.filter((visit) => !unsure.includes(visit)), unsure, bots };
}

function sourceOf(visit) {
  const outside = visit.requests.find(({ referrer }) => referrer !== '-' && !SITE_URL.test(referrer));
  const host = outside ? new URL(outside.referrer).hostname : '';
  // Apps often send no referrer, so the links placed there also name their source in the address.
  const cameByLink = (source) => visit.requests.some(({ url }) => url.includes(`utm_source=${source}`));
  if (/itch\.(io|zone)$/.test(host) || cameByLink('itch')) return 'itch.io';
  // Before Google, because the YouTube app calls itself com.google.android.youtube.
  if (/(^|\.)(youtube(\.com)?|youtu\.be)$/.test(host) || cameByLink('youtube')) return 'YouTube';
  if (/(^|\.)google\./.test(host)) return 'Google';
  return host || 'pata nahi';
}

export function describeVisit(visit, gameSlugs) {
  const { userAgent } = visit.requests[0];
  const pages = pagesOf(visit);
  // The home page's own address may be missing from an old log, but its files name it.
  if (!pages.length) pages.push(new URL(visit.requests.find(({ referrer }) => SITE_URL.test(referrer)).referrer).pathname);
  const games = [...new Set(pages.map((page) => page.split('/')[1]).filter((slug) => gameSlugs.includes(slug)))];
  return {
    from: visit.requests[0].time,
    minutes: Math.round(lengthMs(visit) / MINUTE_MS),
    device: DEVICES.find(([, pattern]) => pattern.test(userAgent))?.[0] ?? 'pata nahi',
    source: sourceOf(visit),
    games,
    otherPages: pages.filter((page) => !gameSlugs.includes(page.split('/')[1])),
  };
}
