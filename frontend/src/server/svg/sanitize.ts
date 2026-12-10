/**
 * Strict XML-based SVG sanitizer and metadata extractor for untrusted model-generated SVGs.
 * Async because embedded raster validation uses sharp.
 */

import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import sharp from 'sharp';

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const XLINK_NS = 'http://www.w3.org/1999/xlink';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';

export const ALLOWED_ELEMENTS: ReadonlySet<string> = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
  'mask',
  'pattern',
  'use',
  'image',
  'title',
  'desc',
  'style',
]);

export const FORBIDDEN_ELEMENTS: ReadonlySet<string> = new Set([
  'script',
  'foreignObject',
  'iframe',
  'object',
  'embed',
  'audio',
  'video',
  'animate',
  'animateTransform',
  'animateMotion',
  'set',
  'handler',
]);

/** Declared MIME type -> sharp format name. */
export const ALLOWED_IMAGE_MIMES: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
};

const DATA_URI_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/i;
const UNSAFE_CSS_RE = /(@import|expression\s*\(|javascript:|vbscript:|-moz-binding|behavior\s*:)/i;
const CSS_URL_RE = /url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi;
const STRICT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const STRICT_FLOAT_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const MAX_EMBEDDED_PIXELS = 40_000_000;

export class SvgSanitizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SvgSanitizationError';
  }
}

export interface SvgLimits {
  maxSvgBytes: number;
  maxNodes: number;
  maxDepth: number;
  maxLayers: number;
  maxPathDataLength: number;
  maxEmbeddedImages: number;
  maxEmbeddedImageBytes: number;
  maxTotalEmbeddedBytes: number;
}

export const DEFAULT_SVG_LIMITS: SvgLimits = {
  maxSvgBytes: 5 * 1024 * 1024,
  maxNodes: 5_000,
  maxDepth: 32,
  maxLayers: 200,
  maxPathDataLength: 250_000,
  maxEmbeddedImages: 32,
  maxEmbeddedImageBytes: 2 * 1024 * 1024,
  maxTotalEmbeddedBytes: 8 * 1024 * 1024,
};

export interface ExtractedSvgLayer {
  id: string;
  name: string;
  tag: string;
  order: number;
  editableText: boolean;
  hasRaster: boolean;
}

export interface SanitizedSvgResult {
  svgText: string;
  width: number | null;
  height: number | null;
  viewBox: string | null;
  layers: ExtractedSvgLayer[];
  warnings: string[];
}

/** Python-style round(): half to even. */
function roundHalfEven(x: number): number {
  const floor = Math.floor(x);
  const diff = x - floor;
  if (diff < 0.5) return floor;
  if (diff > 0.5) return floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

function parseDimension(val: string | null | undefined): number | null {
  if (!val) return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/.exec(val);
  if (!m) return null;
  return Math.max(1, roundHalfEven(parseFloat(m[1] as string)));
}

function isSafeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('#');
}

function normalizeCssForInspection(cssText: string): string {
  // Strip CSS comments (e.g. u/*x*/rl(...))
  const noComments = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  // Decode CSS backslash escapes (e.g. \75rl(...) or \6a avascript:)
  return noComments.replace(
    /\\([0-9a-fA-F]{1,6})\s?|\\([^\r\n\f0-9a-fA-F])/g,
    (_m, hex: string | undefined, other: string | undefined) => {
      if (hex) {
        const code = parseInt(hex, 16);
        if (code > 0 && code <= 0x10ffff) return String.fromCodePoint(code);
      }
      return other ?? '';
    },
  );
}

function sanitizeCssText(cssText: string): string {
  const normalized = normalizeCssForInspection(cssText);
  if (UNSAFE_CSS_RE.test(normalized)) {
    throw new SvgSanitizationError('Unsafe CSS construct detected in SVG.');
  }
  for (const m of normalized.matchAll(CSS_URL_RE)) {
    if (!(m[1] ?? '').trim().startsWith('#')) {
      throw new SvgSanitizationError('External or unsafe URL reference in SVG CSS.');
    }
  }
  return normalized;
}

async function validateEmbeddedDataUri(
  uri: string,
  limits: SvgLimits,
  totalEmbeddedBytes: number,
): Promise<number> {
  const match = DATA_URI_RE.exec(uri.trim());
  if (!match) {
    throw new SvgSanitizationError(
      'Embedded <image> must use a base64 data URI with image/png, image/jpeg, or image/webp.',
    );
  }
  const declaredMime = (match[1] ?? '').toLowerCase();
  const expectedFormat = ALLOWED_IMAGE_MIMES[declaredMime];
  if (!expectedFormat) {
    throw new SvgSanitizationError(`Unsupported embedded image MIME type '${declaredMime}'.`);
  }

  const b64Payload = (match[2] ?? '').replace(/\s+/g, '');
  if (!STRICT_BASE64_RE.test(b64Payload)) {
    throw new SvgSanitizationError('Invalid base64 payload in embedded <image>.');
  }
  const decoded = Buffer.from(b64Payload, 'base64');

  if (decoded.length === 0 || decoded.length > limits.maxEmbeddedImageBytes) {
    throw new SvgSanitizationError(
      `Embedded image size (${decoded.length} bytes) exceeds limit (${limits.maxEmbeddedImageBytes} bytes).`,
    );
  }
  if (totalEmbeddedBytes + decoded.length > limits.maxTotalEmbeddedBytes) {
    throw new SvgSanitizationError(
      `Total embedded raster payload exceeds limit (${limits.maxTotalEmbeddedBytes} bytes).`,
    );
  }

  try {
    const img = sharp(decoded, { limitInputPixels: MAX_EMBEDDED_PIXELS, failOn: 'warning' });
    const meta = await img.metadata();
    if (meta.format !== expectedFormat) {
      throw new SvgSanitizationError(
        `Embedded image content (${meta.format}) does not match declared MIME type '${declaredMime}'.`,
      );
    }
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    if (w <= 0 || h <= 0 || w * h > MAX_EMBEDDED_PIXELS) {
      throw new SvgSanitizationError(`Invalid embedded image dimensions ${w}x${h}.`);
    }
    // Full decode to detect truncated/corrupt data (Pillow's verify() equivalent).
    await sharp(decoded, { limitInputPixels: MAX_EMBEDDED_PIXELS, failOn: 'warning' }).stats();
  } catch (exc) {
    if (exc instanceof SvgSanitizationError) throw exc;
    throw new SvgSanitizationError(
      `Corrupt embedded raster image: ${exc instanceof Error ? exc.message : String(exc)}`,
    );
  }

  return decoded.length;
}

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function childElements(elem: Element): Element[] {
  const out: Element[] = [];
  for (let n = elem.firstChild; n; n = n.nextSibling) {
    if (isElement(n)) out.push(n);
  }
  return out;
}

function localNameOf(elem: Element): string {
  return elem.localName || elem.tagName;
}

/** Element itself plus all descendants (ElementTree's iter()). */
function iterElements(elem: Element): Element[] {
  const out: Element[] = [elem];
  for (const c of childElements(elem)) out.push(...iterElements(c));
  return out;
}

function fail(msg: string): never {
  throw new SvgSanitizationError(msg);
}

/** Parse, validate, and sanitize an untrusted SVG document. */
export async function sanitizeSvg(
  rawSvg: Uint8Array | string,
  options: { limits?: Partial<SvgLimits> } = {},
): Promise<SanitizedSvgResult> {
  const cfg: SvgLimits = { ...DEFAULT_SVG_LIMITS, ...(options.limits ?? {}) };
  const rawBytes = typeof rawSvg === 'string' ? Buffer.from(rawSvg, 'utf-8') : rawSvg;
  if (rawBytes.length === 0 || rawBytes.every((b) => b === 32 || (b >= 9 && b <= 13))) {
    fail('SVG output is empty.');
  }
  if (rawBytes.length > cfg.maxSvgBytes) {
    fail(`SVG byte size (${rawBytes.length}) exceeds limit (${cfg.maxSvgBytes} bytes).`);
  }

  let textPreview: string;
  try {
    textPreview = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(rawBytes);
  } catch (exc) {
    return fail(`SVG is not valid UTF-8: ${exc instanceof Error ? exc.message : String(exc)}`);
  }

  // Reject DTD, external entities, and XML entity expansion attacks before parsing
  if (/<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)\b/i.test(textPreview)) {
    fail('DTD and XML entity declarations are forbidden in SVG.');
  }

  let doc: Document;
  try {
    doc = new DOMParser({
      // Be strict like ElementTree: any warning/error/fatal aborts parsing.
      onError: (level, msg) => {
        throw new SvgSanitizationError(`Malformed SVG XML (${level}): ${msg}`);
      },
    }).parseFromString(textPreview, 'application/xml') as unknown as Document;
  } catch (exc) {
    if (exc instanceof SvgSanitizationError) throw exc;
    return fail(`Malformed SVG XML: ${exc instanceof Error ? exc.message : String(exc)}`);
  }

  const root = doc.documentElement as unknown as Element | null;
  if (!root) fail('Malformed SVG XML: no root element.');
  // Exactly one root element; no stray text outside it.
  for (let n = doc.firstChild; n; n = n.nextSibling) {
    if (n === root) continue;
    if (isElement(n)) fail('Malformed SVG XML: multiple root elements.');
    if (n.nodeType === 3 && (n.nodeValue ?? '').trim()) {
      fail('Malformed SVG XML: junk after document element.');
    }
  }

  const rootNs = root.namespaceURI;
  if (localNameOf(root) !== 'svg' || (rootNs !== null && rootNs !== SVG_NS)) {
    fail('Root element must be <svg> in the SVG namespace.');
  }

  let nodeCount = 0;
  let embeddedImageCount = 0;
  let totalEmbeddedBytes = 0;
  let hasAnyRaster = false;

  const walk = async (elem: Element, depth: number): Promise<void> => {
    nodeCount += 1;
    if (nodeCount > cfg.maxNodes) fail(`SVG node count exceeds limit (${cfg.maxNodes}).`);
    if (depth > cfg.maxDepth) fail(`SVG nesting depth exceeds limit (${cfg.maxDepth}).`);

    const ns = elem.namespaceURI;
    const local = localNameOf(elem);
    if (ns !== null && ns !== SVG_NS) {
      fail(`Unsupported XML namespace '${ns}' on <${local}>.`);
    }
    if (FORBIDDEN_ELEMENTS.has(local) || !ALLOWED_ELEMENTS.has(local)) {
      fail(`Forbidden or unsupported SVG element <${local}>.`);
    }

    if (local === 'path') {
      const d = elem.getAttribute('d') ?? '';
      if (d.length > cfg.maxPathDataLength) fail('SVG <path> data exceeds length limit.');
    }

    // Sanitize <style> text content (text + CDATA), drop comments/PIs everywhere.
    if (local === 'style') {
      let css = '';
      let hasText = false;
      for (const n of Array.from(elem.childNodes)) {
        if (n.nodeType === 3 || n.nodeType === 4) {
          css += n.nodeValue ?? '';
          hasText = true;
        }
      }
      if (hasText && css) {
        const clean = sanitizeCssText(css);
        for (const n of Array.from(elem.childNodes)) {
          if (n.nodeType === 3 || n.nodeType === 4) elem.removeChild(n);
        }
        elem.insertBefore(doc.createTextNode(clean), elem.firstChild);
      }
    }
    for (const n of Array.from(elem.childNodes)) {
      // Comments, PIs, entity references etc. are not preserved.
      if (n.nodeType !== 1 && n.nodeType !== 3 && n.nodeType !== 4) elem.removeChild(n);
    }

    // Inspect and sanitize attributes
    for (const attr of Array.from(elem.attributes)) {
      const attrNs = attr.namespaceURI;
      const attrLocal = attr.localName || attr.name;
      if (attrNs === XMLNS_NS || attr.name === 'xmlns' || attr.name.startsWith('xmlns:')) {
        // Namespace declarations: keep only SVG/XLink (others would only serve rejected content).
        if (attr.value !== SVG_NS && attr.value !== XLINK_NS) elem.removeAttributeNode(attr);
        continue;
      }
      if (attrNs !== null && attrNs !== SVG_NS && attrNs !== XLINK_NS) {
        elem.removeAttributeNode(attr);
        continue;
      }
      const lowerLocal = attrLocal.toLowerCase();
      if (lowerLocal.startsWith('on')) {
        // Strip all event handler attributes (onclick, onload, onerror, etc.)
        elem.removeAttributeNode(attr);
        continue;
      }
      if (lowerLocal === 'style') {
        attr.value = sanitizeCssText(attr.value);
        continue;
      }
      if (lowerLocal === 'href' || lowerLocal === 'src') {
        if (local === 'image') {
          embeddedImageCount += 1;
          if (embeddedImageCount > cfg.maxEmbeddedImages) {
            fail(`Embedded image count exceeds limit (${cfg.maxEmbeddedImages}).`);
          }
          totalEmbeddedBytes += await validateEmbeddedDataUri(
            attr.value,
            cfg,
            totalEmbeddedBytes,
          );
          hasAnyRaster = true;
          attr.value = attr.value.trim();
        } else if (isSafeUrl(attr.value)) {
          attr.value = attr.value.trim();
        } else {
          fail(`External or unsafe URL in '${attrLocal}' on <${local}>.`);
        }
      }
    }

    // Recurse children
    for (const child of childElements(elem)) {
      const childLocal = localNameOf(child);
      if (FORBIDDEN_ELEMENTS.has(childLocal)) fail(`Forbidden SVG element <${childLocal}>.`);
      await walk(child, depth + 1);
    }
  };

  await walk(root, 1);

  // Extract top-level layers
  const layers: ExtractedSvgLayer[] = [];
  for (const child of childElements(root)) {
    const local = localNameOf(child);
    if (['defs', 'title', 'desc', 'style'].includes(local)) continue;
    if (layers.length >= cfg.maxLayers) fail(`SVG layer count exceeds limit (${cfg.maxLayers}).`);
    const idAttr = child.getAttribute('id');
    const layerId = idAttr || `svg_layer_${layers.length}`;
    const layerName =
      child.getAttribute('data-layer-name') ||
      idAttr ||
      (local === 'text' ? 'Text Layer' : `Layer ${layers.length + 1}`);
    const all = iterElements(child);
    layers.push({
      id: layerId,
      name: layerName,
      tag: local,
      order: layers.length,
      editableText: all.some((e) => localNameOf(e) === 'text'),
      hasRaster: all.some((e) => localNameOf(e) === 'image'),
    });
  }

  const warnings: string[] = [];
  if (hasAnyRaster) {
    warnings.push(
      'SVG contains embedded raster image plates; those plates remain raster rather than editable vector geometry.',
    );
  }

  const sanitizedXml = new XMLSerializer().serializeToString(root as never);

  const viewBox = root.hasAttribute('viewBox') ? root.getAttribute('viewBox') : null;
  let width = parseDimension(root.getAttribute('width'));
  let height = parseDimension(root.getAttribute('height'));
  if ((width === null || height === null) && viewBox) {
    const parts = viewBox.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
    if (parts.length === 4) {
      const toDim = (s: string): number | null =>
        STRICT_FLOAT_RE.test(s) ? Math.max(1, roundHalfEven(parseFloat(s))) : null;
      const vw = toDim(parts[2] as string);
      const vh = toDim(parts[3] as string);
      if (vw !== null) {
        width = width || vw;
        if (vh !== null) height = height || vh;
      }
    }
  }

  return { svgText: sanitizedXml, width, height, viewBox, layers, warnings };
}
