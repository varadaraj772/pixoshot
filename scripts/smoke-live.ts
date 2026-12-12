/**
 * Manual live smoke test for real provider keys. Never runs in CI.
 *
 *   npm run smoke:live                      # print the plan, spend nothing
 *   npm run smoke:live -- --yes             # one cheap generation per configured provider
 *   npm run smoke:live -- --provider=gemini --capability=all --yes
 *   npm run smoke:live -- --model=nano-banana-3 --capability=layers --yes
 *
 * Keys are read from env; nothing is written to Settings or cookies. Do not commit keys.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { DEFAULT_MODEL_ID, MODEL_REGISTRY, getAdapterForModel, resolveModel } from '../src/server/adapters/registry';
import { estimateImageCostUsd, formatUsd } from '../src/server/pricing';
import { PROVIDER_IDS, type ProviderId } from '../src/types/providers';
import type { GeneratedAsset, ModelDefinition } from '../src/server/adapters/types';

type Capability = 'generation' | 'transparency' | 'mask' | 'multi-turn' | 'layers' | 'svg' | 'upscale' | 'all';

interface ResultRow {
  provider: string;
  model: string;
  capability: string;
  status: 'ok' | 'failed' | 'skipped';
  ms?: number;
  size?: string;
  mime?: string;
  alpha?: string;
  layers?: string;
  cost?: string;
  note?: string;
}

export const KEY_ENV: Record<ProviderId, string> = {
  gemini: 'GOOGLE_AI_API_KEY',
  openai: 'OPENAI_API_KEY',
  bfl: 'BFL_API_KEY',
  xai: 'XAI_API_KEY',
  bytedance: 'BYTEPLUS_API_KEY',
  fal: 'FAL_KEY',
  ideogram: 'IDEOGRAM_API_KEY',
  luma: 'LUMA_API_KEY',
  kling: 'KLING_API_KEY',
  foundry: 'FOUNDRY_API_KEY',
  qwen: 'DASHSCOPE_API_KEY',
};

export const ENDPOINT_ENV: Partial<Record<ProviderId, string>> = {
  foundry: 'FOUNDRY_ENDPOINT',
  qwen: 'QWEN_ENDPOINT',
};

const args = process.argv.slice(2);
const yes = args.includes('--yes');
const providerFilter = args.find((arg) => arg.startsWith('--provider='))?.split('=')[1] as ProviderId | undefined;
const modelFilter = args.find((arg) => arg.startsWith('--model='))?.split('=')[1];
const capabilityArg = (args.find((arg) => arg.startsWith('--capability='))?.split('=')[1] ?? 'generation') as Capability;
const outDir = args.find((arg) => arg.startsWith('--out='))?.split('=')[1];

if (providerFilter && !PROVIDER_IDS.includes(providerFilter)) {
  console.error(`Unknown provider '${providerFilter}'. Allowed: ${PROVIDER_IDS.join(', ')}`);
  process.exit(2);
}

const VALID_CAPABILITIES: Capability[] = ['generation', 'transparency', 'mask', 'multi-turn', 'layers', 'svg', 'upscale', 'all'];
if (!VALID_CAPABILITIES.includes(capabilityArg)) {
  console.error(`Unknown capability '${capabilityArg}'. Allowed: ${VALID_CAPABILITIES.join(', ')}`);
  process.exit(2);
}

function keyFor(provider: ProviderId): string | null {
  const key = (process.env[KEY_ENV[provider]] || '').trim();
  if (!key) return null;
  const endpointName = ENDPOINT_ENV[provider];
  if (endpointName) {
    const endpoint = (process.env[endpointName] || '').trim();
    if (!endpoint) return null;
    return `${endpoint}\n${key}`;
  }
  return key;
}

function candidates(provider: ProviderId): ModelDefinition[] {
  const statusRank = (model: ModelDefinition) => (model.status === 'available' ? 0 : 1);
  return Object.values(MODEL_REGISTRY)
    .filter((model) => model.provider === provider && model.status !== 'unavailable' && model.status !== 'deprecated')
    .sort((left, right) => statusRank(left) - statusRank(right) || left.id.localeCompare(right.id));
}

const selectedModels: Array<{ provider: ProviderId; model: ModelDefinition }> = [];
if (modelFilter) {
  let model: ModelDefinition;
  try {
    model = resolveModel(modelFilter);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(2);
  }
  if (providerFilter && model.provider !== providerFilter) {
    console.error(`Model '${modelFilter}' belongs to provider '${model.provider}', not '${providerFilter}'.`);
    process.exit(2);
  }
  if (keyFor(model.provider)) selectedModels.push({ provider: model.provider, model });
} else {
  for (const provider of PROVIDER_IDS) {
    if (providerFilter && provider !== providerFilter) continue;
    if (!keyFor(provider)) continue;
    const models = candidates(provider);
    const model = models.find((candidate) => candidate.id === DEFAULT_MODEL_ID) ?? models[0];
    if (model) selectedModels.push({ provider, model });
  }
}

const plannedCapabilities: Capability[] =
  capabilityArg === 'all'
    ? ['generation', 'transparency', 'mask', 'multi-turn', 'layers', 'svg', 'upscale']
    : [capabilityArg];

function supportedCapabilities(model: ModelDefinition): Capability[] {
  return plannedCapabilities.filter((capability) => {
    if (capability === 'generation') return true;
    if (capability === 'transparency') return model.supports_transparency;
    if (capability === 'mask') return model.supports_binary_mask;
    if (capability === 'multi-turn') return model.supports_multi_turn;
    if (capability === 'layers') return model.supports_layer_decomposition;
    if (capability === 'svg') return model.supports_svg_layering;
    if (capability === 'upscale') return model.supports_upscale;
    return false;
  });
}

function pickRatio(model: ModelDefinition): string {
  return model.supported_aspect_ratios.includes('1:1') ? '1:1' : model.supported_aspect_ratios[0]!;
}

function pickResolution(model: ModelDefinition): string {
  if (model.supported_resolutions.includes('1K')) return '1K';
  if (model.supported_resolutions.includes('2K')) return '2K';
  return model.supported_resolutions[0]!;
}

async function sampleInput(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768">
    <rect width="768" height="768" fill="#e7e2da"/>
    <rect x="210" y="190" width="348" height="410" rx="64" fill="#2f6f6a"/>
    <rect x="262" y="240" width="244" height="90" rx="20" fill="#f4f1ec" opacity="0.82"/>
    <circle cx="384" cy="470" r="58" fill="#f4f1ec" opacity="0.55"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function sampleMask(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768">
    <rect width="768" height="768" fill="#000000"/>
    <circle cx="384" cy="400" r="190" fill="#ffffff"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function describeAsset(asset: GeneratedAsset): Promise<Pick<ResultRow, 'size' | 'mime' | 'alpha'>> {
  const meta = await sharp(Buffer.from(asset.data)).metadata().catch(() => null);
  return {
    mime: asset.mimeType,
    size: meta?.width && meta?.height ? `${meta.width}x${meta.height}` : 'unknown',
    alpha: meta ? (meta.hasAlpha ? 'yes' : 'no') : 'unknown',
  };
}

async function writeAsset(provider: string, capability: string, asset: GeneratedAsset): Promise<void> {
  if (!outDir) return;
  await mkdir(outDir, { recursive: true });
  const extension = asset.mimeType === 'image/jpeg' ? 'jpg' : asset.mimeType === 'image/webp' ? 'webp' : 'png';
  const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${provider}-${capability}.${extension}`);
  await writeFile(file, asset.data);
  console.log(`  wrote ${file}`);
}

function summarise(model: ModelDefinition, capability: string, started: number, note?: string): ResultRow {
  const cost = estimateImageCostUsd(model.id, pickResolution(model), 1);
  return {
    provider: model.provider,
    model: model.id,
    capability,
    status: 'ok',
    ms: Date.now() - started,
    cost: cost === null ? 'unknown' : formatUsd(cost),
    note,
  };
}

async function runCapability(
  provider: ProviderId,
  model: ModelDefinition,
  capability: Capability,
  apiKey: string,
  input: Buffer,
  mask: Buffer,
  rows: ResultRow[]
): Promise<GeneratedAsset | null> {
  const { adapter } = getAdapterForModel(model.id);
  const started = Date.now();
  const ratio = pickRatio(model);
  const resolution = pickResolution(model);
  try {
    if (capability === 'generation' || capability === 'transparency' || capability === 'mask') {
      const result = await adapter.generate({
        model,
        apiKey,
        prompt: 'Clean studio product photo of a matte ceramic cup on a light background, soft light, centered',
        imageBytes: input,
        mimeType: 'image/png',
        aspectRatio: ratio,
        resolution,
        quality: 'low',
        transparentBackground: capability === 'transparency',
        maskBytes: capability === 'mask' ? mask : null,
        maskMode: capability === 'mask' ? 'binary' : null,
      });
      const asset = result.assets[0]!;
      const described = await describeAsset(asset);
      const row: ResultRow = {
        ...summarise(model, capability, started),
        ...described,
        note: result.interactionId ? 'interaction id returned' : undefined,
      };
      if (capability === 'transparency' && described.alpha !== 'yes') {
        row.status = 'failed';
        row.note = 'model declares transparency but the result has no alpha channel';
      }
      rows.push(row);
      await writeAsset(provider, capability, asset);
      return asset;
    }

    if (capability === 'multi-turn') {
      const first = await adapter.generate({
        model,
        apiKey,
        prompt: 'Studio photo of a matte ceramic cup on a light background',
        imageBytes: input,
        mimeType: 'image/png',
        aspectRatio: ratio,
        resolution,
        quality: 'low',
        multiTurn: true,
      });
      const asset = first.assets[0]!;
      const described = await describeAsset(asset);
      rows.push({
        ...summarise(model, 'multi-turn (turn 1)', started),
        ...described,
        status: first.interactionId ? 'ok' : 'failed',
        note: first.interactionId ? 'interaction id returned' : 'model declares multi-turn but returned no interaction id',
      });
      await writeAsset(provider, 'multi-turn-1', asset);

      if (!first.interactionId) return asset;
      const secondStart = Date.now();
      const second = await adapter.generate({
        model,
        apiKey,
        prompt: 'Make the background pure white and keep the cup unchanged',
        imageBytes: null,
        mimeType: 'image/png',
        aspectRatio: ratio,
        resolution,
        quality: 'low',
        multiTurn: true,
        previousInteractionId: first.interactionId,
      });
      const secondAsset = second.assets[0]!;
      rows.push({
        ...summarise(model, 'multi-turn (turn 2)', secondStart),
        ...(await describeAsset(secondAsset)),
        note: second.interactionId ? 'context kept' : 'no interaction id',
      });
      await writeAsset(provider, 'multi-turn-2', secondAsset);
      return secondAsset;
    }

    if (capability === 'layers') {
      const result = await adapter.decomposeLayers({
        model,
        apiKey,
        imageBytes: input,
        mimeType: 'image/png',
        resolution: model.max_mask_resolution === '2K' ? '2K' : resolution,
        targetLayers: 3,
      });
      rows.push({
        ...summarise(model, 'layers', started),
        layers: `${result.layers.length} layers${result.alignmentGuaranteed ? ', aligned' : ''}`,
        note: result.alignmentGuaranteed ? undefined : result.alignmentNote,
      });
      if (result.layers[0]) await writeAsset(provider, 'layer-1', result.layers[0]);
      return null;
    }

    if (capability === 'svg') {
      const result = await adapter.generateSvgLayers({
        model,
        apiKey,
        prompt: 'Minimal coffee badge with editable headline text and a simple cup icon',
        imageBytes: null,
        mimeType: null,
        resolution: resolution === '1K' ? '1K' : '2K',
      });
      rows.push({
        ...summarise(model, 'svg', started),
        layers: `${result.layers.length} layers`,
        note: `${result.width ?? '?'}x${result.height ?? '?'}${result.warnings.length ? `, ${result.warnings.length} warnings` : ''}`,
      });
      if (outDir) {
        await mkdir(outDir, { recursive: true });
        const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${provider}-svg.svg`);
        await writeFile(file, result.svgText);
        console.log(`  wrote ${file}`);
      }
      return null;
    }

    if (capability === 'upscale') {
      const result = await adapter.upscale({
        model,
        apiKey,
        images: [{ data: input, mimeType: 'image/png', name: 'input.png' }],
        target: '2K',
      });
      const asset = result.assets[0]!;
      rows.push({
        ...summarise(model, 'upscale', started),
        ...(await describeAsset(asset)),
      });
      await writeAsset(provider, 'upscale', asset);
      return asset;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    rows.push({
      provider,
      model: model.id,
      capability,
      status: 'failed',
      ms: Date.now() - started,
      note: message.slice(0, 240),
    });
  }
  return null;
}

async function main() {
  if (selectedModels.length === 0) {
    console.log('No provider keys found. Set one or more of:');
    for (const provider of PROVIDER_IDS) {
      const endpoint = ENDPOINT_ENV[provider];
      console.log(`- ${provider}: ${KEY_ENV[provider]}${endpoint ? ` and ${endpoint}` : ''}`);
    }
    console.log('\nNothing was called.');
    return;
  }

  const plan: Array<{ provider: ProviderId; model: ModelDefinition; capabilities: Capability[] }> = [];
  const skipped: ResultRow[] = [];
  for (const { provider, model } of selectedModels) {
    const supported = supportedCapabilities(model);
    for (const capability of plannedCapabilities) {
      if (!supported.includes(capability)) {
        skipped.push({
          provider,
          model: model.id,
          capability,
          status: 'skipped',
          note: 'model does not declare this capability',
        });
      }
    }
    if (supported.length > 0) plan.push({ provider, model, capabilities: supported });
  }

  const calls = plan.reduce(
    (total, item) => total + item.capabilities.reduce((sum, capability) => sum + (capability === 'multi-turn' ? 2 : 1), 0),
    0
  );
  let knownCost = 0;
  let unpricedCalls = 0;
  for (const item of plan) {
    const count = item.capabilities.reduce(
      (sum, capability) => sum + (capability === 'multi-turn' ? 2 : 1),
      0
    );
    const perCall = estimateImageCostUsd(item.model.id, pickResolution(item.model), 1);
    if (perCall === null) unpricedCalls += count;
    else knownCost += perCall * count;
  }

  console.log('Live provider smoke plan');
  console.log(`Providers: ${plan.map((item) => item.provider).join(', ') || 'none'}`);
  console.log(`Requests: ${calls} (at least; some capabilities make an extra call)`);
  console.log(
    `Known list-price cost: ${formatUsd(knownCost)} across ${calls - unpricedCalls} of ${calls} calls` +
      (unpricedCalls > 0 ? `; ${unpricedCalls} calls are unpriced` : '')
  );
  if (skipped.length > 0) console.log(`Skipped: ${skipped.length} unsupported capability checks`);
  console.log('');

  for (const item of plan) {
    console.log(`${item.provider} / ${item.model.name} (${item.model.id}): ${item.capabilities.join(', ')}`);
  }

  if (!yes) {
    console.log('\nDry run. Re-run with --yes to call the providers and spend money.');
    return;
  }

  const input = await sampleInput();
  const mask = await sampleMask();
  const rows: ResultRow[] = [...skipped];

  for (const item of plan) {
    const apiKey = keyFor(item.provider);
    if (!apiKey) continue;
    for (const capability of item.capabilities) {
      process.stdout.write(`- ${item.provider} ${capability}... `);
      await runCapability(item.provider, item.model, capability, apiKey, input, mask, rows);
      const row = rows[rows.length - 1];
      console.log(row?.status === 'ok' ? `ok ${row.ms}ms` : `failed: ${row?.note ?? 'unknown error'}`);
    }
  }

  console.log('');
  console.table(rows);

  const failures = rows.filter((row) => row.status === 'failed');
  if (failures.length > 0) {
    console.error(`\n${failures.length} live check(s) failed.`);
    process.exit(1);
  }
  console.log('\nAll configured live checks passed.');
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
