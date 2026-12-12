import { db } from '../lib/dexie';
import { stampProvenance } from '../lib/provenance';
import { getApiBaseUrl } from '../lib/config';
import { SessionApiError } from './sessionService';
import type {
  DecomposeApiResponse,
  LayerProjectManifest,
  SessionLayer,
} from '../../types/layers';
import type { EditingSession } from '../../types/sessions';

function decodeDataUrlToBlob(dataUrl: string, fallbackMime = 'image/png'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    return new Blob([], { type: fallbackMime });
  }
  const header = dataUrl.slice(0, commaIdx);
  const b64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = /data:([^;]+);/i.exec(header);
  const mime = mimeMatch?.[1] || fallbackMime;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function makeLayerId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function isDecomposeApiResponse(value: unknown): value is DecomposeApiResponse {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    rec.success === true &&
    typeof rec.decomposition_id === 'string' &&
    typeof rec.canvas_width === 'number' &&
    typeof rec.canvas_height === 'number' &&
    typeof rec.alignment_guaranteed === 'boolean' &&
    typeof rec.alignment_note === 'string' &&
    Array.isArray(rec.layers)
  );
}

export async function getSessionLayers(sessionId: string): Promise<SessionLayer[]> {
  return db.sessionLayers.where('sessionId').equals(sessionId).sortBy('order');
}

export async function decomposeSessionImage(params: {
  session: EditingSession;
  sourceImageId: string;
  sourceBlob: Blob;
  sourceName?: string;
  instructions?: string;
  targetLayers?: number;
  aspectRatio?: string;
  resolution?: string;
  signal?: AbortSignal;
}): Promise<{
  layers: SessionLayer[];
  decompositionId: string;
  interactionId: string | null;
}> {
  const formData = new FormData();
  formData.append('image', params.sourceBlob, params.sourceName || 'source.png');
  formData.append('model', params.session.modelId);
  formData.append('aspect_ratio', params.aspectRatio || '1:1');
  formData.append('resolution', params.resolution || '2K');
  formData.append('thinking_level', 'high');
  if (params.instructions?.trim()) {
    formData.append('instructions', params.instructions.trim());
  }
  if (params.targetLayers !== undefined) {
    formData.append('target_layers', String(params.targetLayers));
  }

  const response = await fetch(
    `${getApiBaseUrl()}/api/v2/sessions/${params.session.id}/decompose`,
    {
      method: 'POST',
      body: formData,
      signal: params.signal,
    }
  );

  const raw: unknown = await response.json();
  if (!response.ok) {
    const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const detail = typeof rec.detail === 'string' ? rec.detail : `HTTP ${response.status}`;
    const code = typeof rec.code === 'string' ? rec.code : undefined;
    throw new SessionApiError(detail, response.status, code);
  }

  if (!isDecomposeApiResponse(raw)) {
    throw new SessionApiError('Invalid layer decomposition response from server.', 502);
  }

  const now = Date.now();
  const layers: SessionLayer[] = raw.layers.map((item, idx) => ({
    id: makeLayerId(`lyr_${idx}`),
    sessionId: params.session.id,
    sourceImageId: params.sourceImageId,
    decompositionId: raw.decomposition_id,
    name: item.name || (idx === 0 ? 'Background' : `Layer ${idx}`),
    order: item.order,
    visible: true,
    blob: decodeDataUrlToBlob(item.url, item.mime_type || 'image/png'),
    mimeType: item.mime_type || 'image/png',
    metadata: {
      width: item.width,
      height: item.height,
      hasAlpha: item.has_alpha,
      offsetX: item.offset_x,
      offsetY: item.offset_y,
      alignmentMode: item.alignment_mode,
    },
    canvasWidth: raw.canvas_width,
    canvasHeight: raw.canvas_height,
    alignmentGuaranteed: raw.alignment_guaranteed,
    alignmentNote: raw.alignment_note,
    createdAt: now + idx,
    updatedAt: now + idx,
  }));

  await db.transaction('rw', db.sessionLayers, db.editingSessions, async () => {
    await db.sessionLayers.where('sessionId').equals(params.session.id).delete();
    await db.sessionLayers.bulkPut(layers);
    const existing = await db.editingSessions.get(params.session.id);
    if (existing) {
      await db.editingSessions.put({
        ...existing,
        currentInteractionId: raw.interaction_id ?? existing.currentInteractionId,
        updatedAt: now,
      });
    }
  });

  return {
    layers,
    decompositionId: raw.decomposition_id,
    interactionId: raw.interaction_id,
  };
}

export async function updateLayerVisibility(
  layerId: string,
  visible: boolean
): Promise<void> {
  await db.sessionLayers.update(layerId, { visible, updatedAt: Date.now() });
}

export async function renameSessionLayer(layerId: string, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) return;
  await db.sessionLayers.update(layerId, { name: clean, updatedAt: Date.now() });
}

export async function reorderSessionLayers(orderedLayerIds: string[]): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.sessionLayers, async () => {
    for (let i = 0; i < orderedLayerIds.length; i += 1) {
      const id = orderedLayerIds[i];
      if (id) {
        await db.sessionLayers.update(id, { order: i, updatedAt: now });
      }
    }
  });
}

export async function deleteSessionLayer(layerId: string): Promise<void> {
  await db.sessionLayers.delete(layerId);
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode layer PNG.'));
    };
    img.src = url;
  });
}

export async function compositeLayersToPng(
  layers: SessionLayer[],
  canvasWidth: number,
  canvasHeight: number
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  const visibleLayers = [...layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.order - b.order);

  for (const layer of visibleLayers) {
    const img = await loadImageFromBlob(layer.blob);
    const x = layer.metadata.offsetX ?? 0;
    const y = layer.metadata.offsetY ?? 0;
    // Never stretch or crop: draw at exact native layer dimensions
    ctx.drawImage(img, x, y, layer.metadata.width, layer.metadata.height);
  }

  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas.toBlob is unavailable.'));
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to export composition PNG.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

// ---------------------------------------------------------------------------
// Minimal zero-dependency CRC-32 + STORE ZIP archive builder
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i] ?? 0;
    crc = (CRC32_TABLE[(crc ^ b) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function sanitizeZipEntryName(rawName: string, seenNames?: Set<string>): string {
  if (!rawName || typeof rawName !== 'string') {
    throw new Error('ZIP entry name must be a non-empty string.');
  }
  if (rawName.includes('\0')) {
    throw new Error('ZIP entry name contains a null byte.');
  }
  if (/^[a-zA-Z]:/.test(rawName) || rawName.startsWith('/') || rawName.startsWith('\\')) {
    throw new Error(`ZIP entry name '${rawName}' must be a relative path.`);
  }
  const normalized = rawName.replace(/\\/g, '/');
  const segments = normalized.split('/');
  if (segments.some((seg) => !seg || seg === '.' || seg === '..')) {
    throw new Error(`ZIP entry name '${rawName}' contains invalid path segments.`);
  }
  const cleanPath = segments.join('/');
  if (seenNames) {
    if (seenNames.has(cleanPath)) {
      throw new Error(`Duplicate ZIP entry path '${cleanPath}'.`);
    }
    seenNames.add(cleanPath);
  }
  return cleanPath;
}

export function buildZipArchive(
  entries: Array<{ name: string; data: Uint8Array }>
): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  const seenNames = new Set<string>();
  let offset = 0;

  for (const entry of entries) {
    const safeEntryName = sanitizeZipEntryName(entry.name, seenNames);
    const nameBytes = encoder.encode(safeEntryName);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, entry.data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  let centralSize = 0;
  for (const part of centralParts) {
    centralSize += part.length;
  }

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(endRecord),
  ];
  return new Blob(blobParts, { type: 'application/zip' });
}

export async function exportLayerProjectZip(params: {
  sessionId: string;
  layers: SessionLayer[];
  sourceBlob: Blob | null;
  compositionBlob: Blob | null;
  canvasWidth: number;
  canvasHeight: number;
}): Promise<Blob> {
  const ordered = [...params.layers].sort((a, b) => a.order - b.order);
  const first = ordered[0];
  const manifest: LayerProjectManifest = {
    version: 1,
    sessionId: params.sessionId,
    decompositionId: first?.decompositionId || 'local',
    canvasWidth: params.canvasWidth,
    canvasHeight: params.canvasHeight,
    alignmentGuaranteed: first?.alignmentGuaranteed ?? false,
    alignmentNote: first?.alignmentNote ?? '',
    exportedAt: new Date().toISOString(),
    provenance: {
      digitalSourceType: 'trainedAlgorithmicMedia',
      note: 'AI-generated layers include IPTC DigitalSourceType metadata. Keep it for Google Merchant Center and marketplace disclosure.',
    },
    layers: ordered.map((layer, idx) => {
      const slug = layer.name
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
      return {
        id: layer.id,
        file: `layers/${String(idx).padStart(2, '0')}-${slug || 'layer'}-${idx}.png`,
        name: layer.name,
        order: layer.order,
        visible: layer.visible,
        width: layer.metadata.width,
        height: layer.metadata.height,
        hasAlpha: layer.metadata.hasAlpha,
        offsetX: layer.metadata.offsetX,
        offsetY: layer.metadata.offsetY,
        alignmentMode: layer.metadata.alignmentMode,
      };
    }),
  };

  const entries: Array<{ name: string; data: Uint8Array }> = [
    {
      name: 'manifest.json',
      data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    },
  ];

  for (let i = 0; i < ordered.length; i += 1) {
    const layer = ordered[i];
    const manifestEntry = manifest.layers[i];
    if (layer && manifestEntry) {
      entries.push({
        name: manifestEntry.file,
        data: stampProvenance(new Uint8Array(await layer.blob.arrayBuffer()), 'image/png', {
          creatorTool: 'Pixoshot',
        }),
      });
    }
  }

  if (params.sourceBlob) {
    entries.push({
      name: 'original.png',
      data: new Uint8Array(await params.sourceBlob.arrayBuffer()),
    });
  }

  if (params.compositionBlob) {
    entries.push({
      name: 'composition.png',
      data: stampProvenance(
        new Uint8Array(await params.compositionBlob.arrayBuffer()),
        'image/png',
        { creatorTool: 'Pixoshot' }
      ),
    });
  }

  return buildZipArchive(entries);
}
