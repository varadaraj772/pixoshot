import type { ProviderId } from '../../types/providers';
import { db } from '../lib/dexie';
import { getApiBaseUrl } from '../lib/config';
import { SessionApiError } from './sessionService';
import type {
  SvgEditableTextNode,
  SvgLayerNode,
  SvgLayeringApiResponse,
  SvgProjectRecord,
} from '../../types/svg';

function makeSvgId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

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

function isSvgLayeringApiResponse(value: unknown): value is SvgLayeringApiResponse {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    rec.success === true &&
    typeof rec.svg_id === 'string' &&
    typeof rec.svg === 'string' &&
    Array.isArray(rec.layers) &&
    Array.isArray(rec.warnings)
  );
}

const SKIPPED_SVG_TAGS = new Set(['defs', 'title', 'desc', 'style']);

function parseSvgXml(svgText: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const parseErr = doc.querySelector('parsererror');
  if (parseErr || !doc.documentElement || doc.documentElement.localName !== 'svg') {
    throw new Error('Invalid or malformed SVG XML.');
  }
  return doc;
}

function serializeSvgXml(doc: Document): string {
  return new XMLSerializer().serializeToString(doc.documentElement);
}

function parseTransformValues(transformAttr: string | null): {
  translateX: number;
  translateY: number;
  scale: number;
} {
  if (!transformAttr) {
    return { translateX: 0, translateY: 0, scale: 1 };
  }
  const tMatch = /translate\(\s*([-+]?\d*\.?\d+)(?:[\s,]+([-+]?\d*\.?\d+))?\s*\)/.exec(
    transformAttr
  );
  const sMatch = /scale\(\s*([-+]?\d*\.?\d+)/.exec(transformAttr);
  return {
    translateX: tMatch ? Number(tMatch[1]) || 0 : 0,
    translateY: tMatch && tMatch[2] ? Number(tMatch[2]) || 0 : 0,
    scale: sMatch ? Number(sMatch[1]) || 1 : 1,
  };
}

function updateTransformString(
  existing: string | null,
  translateX: number,
  translateY: number,
  scale: number
): string {
  const cleaned = (existing || '')
    .replace(/translate\([^)]*\)/g, '')
    .replace(/scale\([^)]*\)/g, '')
    .trim();
  const parts: string[] = [];
  if (translateX !== 0 || translateY !== 0) {
    parts.push(`translate(${translateX} ${translateY})`);
  }
  if (scale !== 1) {
    parts.push(`scale(${scale})`);
  }
  if (cleaned) {
    parts.push(cleaned);
  }
  return parts.join(' ');
}

export function parseSvgDocument(svgText: string): {
  layers: SvgLayerNode[];
  textNodes: SvgEditableTextNode[];
} {
  const doc = parseSvgXml(svgText);
  const root = doc.documentElement;
  const layers: SvgLayerNode[] = [];
  const textNodes: SvgEditableTextNode[] = [];

  const children = Array.from(root.children);
  for (const child of children) {
    const tag = child.localName;
    if (SKIPPED_SVG_TAGS.has(tag)) continue;

    const existingId = child.getAttribute('id') || `svg_layer_${layers.length}`;
    const name =
      child.getAttribute('data-layer-name') ||
      child.getAttribute('id') ||
      (tag === 'text' ? 'Text Layer' : `Layer ${layers.length + 1}`);
    const visible =
      child.getAttribute('display') !== 'none' &&
      child.getAttribute('visibility') !== 'hidden';
    const hasText = tag === 'text' || child.querySelector('text') !== null;
    const hasRaster = tag === 'image' || child.querySelector('image') !== null;
    const tx = parseTransformValues(child.getAttribute('transform'));

    layers.push({
      id: existingId,
      name,
      tag,
      order: layers.length,
      visible,
      editableText: hasText,
      hasRaster,
      translateX: tx.translateX,
      translateY: tx.translateY,
      scale: tx.scale,
    });
  }

  const allTexts = Array.from(root.querySelectorAll('text'));
  allTexts.forEach((el, idx) => {
    const tid = el.getAttribute('id') || `svg_text_${idx}`;
    const anchor = el.getAttribute('text-anchor');
    const validAnchor: 'start' | 'middle' | 'end' =
      anchor === 'middle' || anchor === 'end' ? anchor : 'start';
    textNodes.push({
      id: tid,
      text: el.textContent ?? '',
      fontSize: el.getAttribute('font-size') || '24',
      fill: el.getAttribute('fill') || '#18181b',
      textAnchor: validAnchor,
    });
  });

  return { layers, textNodes };
}

function getTopLevelLayerElements(doc: Document): Element[] {
  return Array.from(doc.documentElement.children).filter(
    (el) => !SKIPPED_SVG_TAGS.has(el.localName)
  );
}

function findLayerElementById(doc: Document, layerId: string): Element | null {
  const layers = getTopLevelLayerElements(doc);
  for (let i = 0; i < layers.length; i += 1) {
    const el = layers[i];
    if (!el) continue;
    const id = el.getAttribute('id') || `svg_layer_${i}`;
    if (id === layerId) return el;
  }
  return null;
}

export function applySvgLayerVisibility(
  svgText: string,
  layerId: string,
  visible: boolean
): string {
  const doc = parseSvgXml(svgText);
  const el = findLayerElementById(doc, layerId);
  if (!el) return svgText;
  if (visible) {
    el.removeAttribute('display');
    if (el.getAttribute('visibility') === 'hidden') {
      el.removeAttribute('visibility');
    }
  } else {
    el.setAttribute('display', 'none');
  }
  return serializeSvgXml(doc);
}

export function applySvgLayerRename(
  svgText: string,
  layerId: string,
  name: string
): string {
  const clean = name.trim();
  if (!clean) return svgText;
  const doc = parseSvgXml(svgText);
  const el = findLayerElementById(doc, layerId);
  if (!el) return svgText;
  el.setAttribute('data-layer-name', clean);
  return serializeSvgXml(doc);
}

export function applySvgLayerReorder(
  svgText: string,
  fromIndex: number,
  toIndex: number
): string {
  const doc = parseSvgXml(svgText);
  const layers = getTopLevelLayerElements(doc);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= layers.length ||
    toIndex >= layers.length ||
    fromIndex === toIndex
  ) {
    return svgText;
  }
  const moved = layers[fromIndex];
  const target = layers[toIndex];
  if (!moved || !target) return svgText;

  const root = doc.documentElement;
  if (fromIndex < toIndex) {
    root.insertBefore(moved, target.nextSibling);
  } else {
    root.insertBefore(moved, target);
  }
  return serializeSvgXml(doc);
}

export function applySvgLayerTransform(
  svgText: string,
  layerId: string,
  translateX: number,
  translateY: number,
  scale: number
): string {
  const doc = parseSvgXml(svgText);
  const el = findLayerElementById(doc, layerId);
  if (!el) return svgText;
  const next = updateTransformString(el.getAttribute('transform'), translateX, translateY, scale);
  if (next) {
    el.setAttribute('transform', next);
  } else {
    el.removeAttribute('transform');
  }
  return serializeSvgXml(doc);
}

export function applySvgTextUpdate(
  svgText: string,
  textNodeId: string,
  updates: Partial<Pick<SvgEditableTextNode, 'text' | 'fontSize' | 'fill' | 'textAnchor'>>
): string {
  const doc = parseSvgXml(svgText);
  const allTexts = Array.from(doc.documentElement.querySelectorAll('text'));
  let target: Element | null = null;
  for (let i = 0; i < allTexts.length; i += 1) {
    const el = allTexts[i];
    if (!el) continue;
    const tid = el.getAttribute('id') || `svg_text_${i}`;
    if (tid === textNodeId) {
      target = el;
      break;
    }
  }
  if (!target) return svgText;

  if (updates.text !== undefined) {
    target.textContent = updates.text;
  }
  if (updates.fontSize !== undefined) {
    target.setAttribute('font-size', updates.fontSize);
  }
  if (updates.fill !== undefined) {
    target.setAttribute('fill', updates.fill);
  }
  if (updates.textAnchor !== undefined) {
    target.setAttribute('text-anchor', updates.textAnchor);
  }
  return serializeSvgXml(doc);
}

export async function renderSvgToPngBlob(
  svgText: string,
  width: number,
  height: number
): Promise<Blob> {
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to render SVG to PNG.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width > 0 ? width : 1024;
    canvas.height = height > 0 ? height : 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return await new Promise<Blob>((resolve, reject) => {
      if (typeof canvas.toBlob !== 'function') {
        reject(new Error('Canvas.toBlob is unavailable.'));
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to encode PNG from SVG.'));
          return;
        }
        resolve(blob);
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function generateSvgLayers(params: {
  sessionId: string;
  modelId: string;
  providerId: ProviderId;
  resolution: '1K' | '2K';
  aspectRatio: string;
  prompt?: string;
  instructions?: string;
  sourceImageId?: string | null;
  sourceBlob?: Blob | null;
  sourceName?: string;
  signal?: AbortSignal;
}): Promise<SvgProjectRecord> {
  const formData = new FormData();
  formData.append('model', params.modelId);
  formData.append('resolution', params.resolution);
  formData.append('aspect_ratio', params.aspectRatio || '1:1');
  if (params.prompt?.trim()) {
    formData.append('prompt', params.prompt.trim());
  }
  if (params.instructions?.trim()) {
    formData.append('instructions', params.instructions.trim());
  }
  if (params.sourceBlob) {
    formData.append('image', params.sourceBlob, params.sourceName || 'source.png');
  }

  const response = await fetch(`${getApiBaseUrl()}/api/v2/svg-layering`, {
    method: 'POST',
    body: formData,
    signal: params.signal,
  });

  const raw: unknown = await response.json();
  if (!response.ok) {
    const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const detail = typeof rec.detail === 'string' ? rec.detail : `HTTP ${response.status}`;
    const code = typeof rec.code === 'string' ? rec.code : undefined;
    throw new SessionApiError(detail, response.status, code);
  }

  if (!isSvgLayeringApiResponse(raw)) {
    throw new SessionApiError('Invalid SVG layering response from server.', 502);
  }

  // Validate XML locally before persisting
  parseSvgXml(raw.svg);

  const svgBlob = new Blob([raw.svg], { type: 'image/svg+xml' });
  const pngPreviewBlob = raw.png_preview_url
    ? decodeDataUrlToBlob(raw.png_preview_url, 'image/png')
    : null;
  const now = Date.now();

  const record: SvgProjectRecord = {
    id: makeSvgId('svgproj'),
    sessionId: params.sessionId,
    sourceImageId: params.sourceImageId ?? null,
    modelId: raw.model_id,
    provider: raw.provider,
    resolution: params.resolution,
    originalSvgBlob: svgBlob,
    editedSvgBlob: svgBlob,
    pngPreviewBlob,
    width: raw.width,
    height: raw.height,
    viewBox: raw.view_box,
    warnings: raw.warnings,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', db.svgProjects, async () => {
    await db.svgProjects.where('sessionId').equals(params.sessionId).delete();
    await db.svgProjects.put(record);
  });

  return record;
}

export async function getSvgProjectForSession(
  sessionId: string
): Promise<SvgProjectRecord | null> {
  const list = await db.svgProjects.where('sessionId').equals(sessionId).toArray();
  return list[0] ?? null;
}

export async function saveEditedSvgText(
  projectId: string,
  editedSvgText: string
): Promise<void> {
  parseSvgXml(editedSvgText);
  const blob = new Blob([editedSvgText], { type: 'image/svg+xml' });
  const updated = await db.svgProjects.update(projectId, {
    editedSvgBlob: blob,
    updatedAt: Date.now(),
  });
  if (updated === 0) {
    throw new Error('SVG project record not found in this browser.');
  }
}

export async function deleteSvgProject(projectId: string): Promise<void> {
  await db.svgProjects.delete(projectId);
}
