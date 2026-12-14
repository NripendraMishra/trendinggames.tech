// Submits updated URLs to IndexNow (Bing, Yandex, Seznam, Naver, ChatGPT/Copilot search ecosystem).
// Usage:
//   node scripts/indexnow.mjs                 # submit all URLs from site-dist/sitemap.xml
//   node scripts/indexnow.mjs /pt/ /es/       # submit specific paths or full URLs
//   node scripts/indexnow.mjs --dry-run       # validate key + sitemap and print payload without sending
//
// Important: deploy site-dist/ to the VPS BEFORE running without --dry-run so /<key>.txt is live (HTTP 200).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_DIR = path.join(ROOT, 'site');
const DIST_DIR = path.join(ROOT, 'site-dist');
const HOST = 'trendinggames.tech';
const BASE = `https://${HOST}`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

function findKey() {
  const candidates = fs.readdirSync(SITE_DIR).filter((f) => /^[a-f0-9]{16,128}\.txt$/i.test(f));
  if (candidates.length !== 1) {
    throw new Error(`Expected 1 hex key file in site/, found ${candidates.length}: ${candidates.join(', ')}`);
  }
  const filename = candidates[0];
  const key = fs.readFileSync(path.join(SITE_DIR, filename), 'utf8').trim();
  if (key !== filename.replace(/\.txt$/i, '')) {
    throw new Error(`Key file ${filename} content does not match filename`);
  }
  const distKeyPath = path.join(DIST_DIR, filename);
  if (!fs.existsSync(distKeyPath)) {
    throw new Error(`Missing ${distKeyPath} — run "node scripts/build-site.mjs" first.`);
  }
  return { key, filename, keyLocation: `${BASE}/${filename}` };
}

function readSitemapUrls() {
  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`Missing ${sitemapPath} — run "node scripts/build-site.mjs" first.`);
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

function normalizeUrl(arg) {
  if (arg.startsWith('https://') || arg.startsWith('http://')) {
    const u = new URL(arg);
    if (u.hostname !== HOST) throw new Error(`URL host mismatch (${u.hostname} !== ${HOST}): ${arg}`);
    return u.toString();
  }
  return `${BASE}${arg.startsWith('/') ? arg : `/${arg}`}`;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const urlArgs = args.filter((a) => !a.startsWith('--'));

  const { key, keyLocation } = findKey();
  const urlList = urlArgs.length ? [...new Set(urlArgs.map(normalizeUrl))] : readSitemapUrls();
  if (!urlList.length) throw new Error('No URLs to submit.');

  const payload = { host: HOST, key, keyLocation, urlList };

  if (dryRun) {
    console.log('DRY RUN — payload valid:');
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  // Verify the key file is already live before calling IndexNow
  const keyRes = await fetch(keyLocation);
  const liveKey = keyRes.ok ? (await keyRes.text()).trim() : '';
  if (!keyRes.ok || liveKey !== key) {
    throw new Error(
      `Live key check failed at ${keyLocation} (HTTP ${keyRes.status}). Upload site-dist/ to the VPS first, then re-run.`,
    );
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`IndexNow rejected submission (HTTP ${res.status}): ${text}`);
  }
  console.log(`✔ IndexNow accepted ${urlList.length} URL(s) (HTTP ${res.status})${text ? `: ${text}` : ''}`);
}

main().catch((err) => {
  console.error(`✖ ${err.message}`);
  process.exit(1);
});
