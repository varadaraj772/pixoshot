#!/usr/bin/env node
/**
 * Syncs model availability from official provider model-list APIs.
 *
 * Only providers with a documented list endpoint and an env key are checked. A missing key
 * leaves the previous entry untouched, so a developer run does not wipe production data.
 * Prices, limits and capabilities are not in these APIs; see docs/PROVIDER_UPDATES.md.
 *
 * Usage:
 *   npm run sync:providers          # write providerAvailability.json when it changes
 *   npm run sync:providers -- --check  # exit 1 if the file would change
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUTPUT = path.join(process.cwd(), 'src', 'app', 'content', 'providerAvailability.json');
const REGISTRY = path.join(process.cwd(), 'src', 'server', 'adapters', 'registry.ts');
const CHECK_ONLY = process.argv.includes('--check');

/**
 * Providers with a documented, free model-list endpoint. Add a provider here only when the
 * endpoint is documented by the provider and returns the same API model ids used by Pixoshot.
 */
export const PROVIDERS = [
  {
    id: 'gemini',
    env: 'GOOGLE_AI_API_KEY',
    url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
    headers: (key) => ({ 'x-goog-api-key': key }),
    extract: (payload) =>
      Array.isArray(payload.models)
        ? payload.models
          .map((model) => String(model.name || '').replace(/^models\//, ''))
          .filter(Boolean)
        : [],
  },
  {
    id: 'openai',
    env: 'OPENAI_API_KEY',
    url: 'https://api.openai.com/v1/models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    extract: (payload) =>
      Array.isArray(payload.data) ? payload.data.map((model) => String(model.id || '')).filter(Boolean) : [],
  },
  {
    id: 'xai',
    env: 'XAI_API_KEY',
    url: 'https://api.x.ai/v1/models',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    extract: (payload) =>
      Array.isArray(payload.data) ? payload.data.map((model) => String(model.id || '')).filter(Boolean) : [],
  },
];

export function normalizeModelIds(ids) {
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))].sort();
}

export function sameModels(left, right) {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function registryApiModelIds(source) {
  return new Set(
    [...source.matchAll(/api_model_id:\s*'([^']+)'/g)].map((match) => match[1])
  );
}

async function readSnapshot() {
  try {
    const parsed = JSON.parse(await readFile(OUTPUT, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.providers && typeof parsed.providers === 'object') {
      return parsed;
    }
  } catch {
    // A missing or invalid file is rebuilt from scratch.
  }
  return { providers: {} };
}

async function fetchModels(provider) {
  const key = (process.env[provider.env] || '').trim();
  if (!key) return { skipped: true };
  try {
    const response = await fetch(provider.url, {
      headers: provider.headers(key),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      return { error: `HTTP ${response.status}` };
    }
    const payload = await response.json();
    return { models: normalizeModelIds(provider.extract(payload)) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

async function main() {
  const snapshot = await readSnapshot();
  const changes = [];
  const warnings = [];

  for (const provider of PROVIDERS) {
    const result = await fetchModels(provider);
    if (result.skipped) {
      console.log(`${provider.id}: skipped (${provider.env} is not set)`);
      continue;
    }
    if (result.error) {
      warnings.push(`${provider.id}: ${result.error}`);
      console.log(`${provider.id}: failed (${result.error}); keeping the previous entry`);
      continue;
    }

    const previous = snapshot.providers[provider.id];
    if (previous && sameModels(previous.models ?? [], result.models)) {
      console.log(`${provider.id}: ${result.models.length} models, no change`);
      continue;
    }

    snapshot.providers[provider.id] = {
      checkedAt: new Date().toISOString().slice(0, 10),
      source: provider.url,
      models: result.models,
    };
    changes.push(`${provider.id}: ${previous ? `${previous.models?.length ?? 0} -> ` : ''}${result.models.length} models`);
    console.log(`${provider.id}: ${result.models.length} models, updated`);
  }

  if (changes.length === 0) {
    console.log('No availability changes.');
    return;
  }

  const registrySource = await readFile(REGISTRY, 'utf8');
  const known = registryApiModelIds(registrySource);
  const live = new Set(Object.values(snapshot.providers).flatMap((entry) => entry.models ?? []));
  const unmapped = [...live].filter((id) => !known.has(id));
  if (unmapped.length > 0) {
    console.log('\nLive model ids not in the Pixoshot registry (new or renamed models):');
    for (const id of unmapped) console.log(`- ${id}`);
  }

  if (CHECK_ONLY) {
    console.log('\n--check: availability would change:');
    for (const change of changes) console.log(`- ${change}`);
    process.exit(1);
  }

  await writeFile(OUTPUT, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  console.log(`\nWrote ${path.relative(process.cwd(), OUTPUT)}`);
  for (const change of changes) console.log(`- ${change}`);

  if (warnings.length > 0) {
    console.log('\nWarnings (previous entries kept):');
    for (const warning of warnings) console.log(`- ${warning}`);
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  await main();
}
