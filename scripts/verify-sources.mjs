#!/usr/bin/env node
/**
 * Checks every official documentation URL used by Pixoshot's content.
 *
 * - 2xx/3xx: ok
 * - 401/403/429: blocked by the site (reported, not a failure)
 * - 404/410/5xx or a network error: broken (exit code 1)
 *
 * Usage: npm run verify:sources [-- --json]
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const CONTENT_DIR = path.join(process.cwd(), 'src', 'app', 'content');
const TIMEOUT_MS = 15_000;
const CONCURRENCY = 6;

const IGNORED_HOSTS = ['localhost', '127.0.0.1', 'example.com'];

function isPlaceholder(url) {
  const lower = url.toLowerCase();
  return (
    IGNORED_HOSTS.some((host) => lower.includes(host)) ||
    lower.includes('your_') ||
    lower.includes('your-') ||
    lower.includes('workspace')
  );
}

function trimUrl(raw) {
  return raw.replace(/[.,;:]+$/, '').replace(/[)\]}"']+$/, '');
}

async function collectUrls() {
  const files = (await readdir(CONTENT_DIR)).filter((file) => file.endsWith('.ts'));
  const urls = new Set();
  for (const file of files) {
    const text = await readFile(path.join(CONTENT_DIR, file), 'utf8');
    for (const match of text.matchAll(/https?:\/\/[^\s"'`<>\]]+/g)) {
      const url = trimUrl(match[0]);
      if (!isPlaceholder(url)) urls.add(url);
    }
  }
  return [...urls].sort();
}

async function check(url) {
  // Many sites (including eBay) return errors for HEAD but serve the page for GET, so
  // always use GET and drop the body as soon as the status is known.
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'PixoshotSourceCheck/1.0 (+https://github.com/varadaraj772/pixoshot)' },
    });
    const status = response.status;
    await response.body?.cancel().catch(() => {});
    if (status >= 200 && status < 400) return { url, status, level: 'ok' };
    if (status === 401 || status === 403 || status === 429) return { url, status, level: 'blocked' };
    return { url, status, level: 'broken' };
  } catch (error) {
    return { url, status: 0, level: 'broken', error: error instanceof Error ? error.message : String(error) };
  }
}

async function runPool(items) {
  const results = [];
  let index = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    for (;;) {
      const current = index;
      index += 1;
      if (current >= items.length) return;
      results.push(await check(items[current]));
    }
  });
  await Promise.all(workers);
  return results;
}

const urls = await collectUrls();
console.log(`Checking ${urls.length} source URLs from ${CONTENT_DIR}...`);
const results = await runPool(urls);
const json = process.argv.includes('--json');
if (json) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const result of results) {
    const suffix = result.error ? ` (${result.error})` : '';
    console.log(`${result.level.toUpperCase().padEnd(7)} ${String(result.status).padEnd(4)} ${result.url}${suffix}`);
  }
}

const blocked = results.filter((result) => result.level === 'blocked');
const broken = results.filter((result) => result.level === 'broken');
console.log(`\n${results.length - blocked.length - broken.length} ok, ${blocked.length} blocked, ${broken.length} broken.`);
if (broken.length > 0) {
  console.error('\nBroken sources need a URL fix or removal:');
  for (const result of broken) console.error(`- ${result.url} (${result.status || result.error})`);
  process.exit(1);
}
