import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { db } from '../app/lib/dexie';

// jsdom's Blob/File/FormData polyfills lose Blob prototypes under Node's structuredClone (used by fake-indexeddb).
// Binding Node's native Blob/File and a compatible FormData ensures IndexedDB + FormData round-trips work cleanly.
class TestFormData {
  private entriesList: Array<[string, string | Blob]> = [];

  append(name: string, value: string | Blob, _filename?: string): void {
    this.entriesList.push([name, value]);
  }

  get(name: string): string | Blob | null {
    const found = this.entriesList.find(([k]) => k === name);
    return found ? found[1] : null;
  }

  getAll(name: string): Array<string | Blob> {
    return this.entriesList.filter(([k]) => k === name).map(([, v]) => v);
  }

  has(name: string): boolean {
    return this.entriesList.some(([k]) => k === name);
  }

  delete(name: string): void {
    this.entriesList = this.entriesList.filter(([k]) => k !== name);
  }

  entries(): IterableIterator<[string, string | Blob]> {
    return this.entriesList.values();
  }

  [Symbol.iterator](): IterableIterator<[string, string | Blob]> {
    return this.entriesList.values();
  }
}

// jsdom's Blob/File/FormData polyfills lose Blob prototypes under Node's structuredClone (used by
// fake-indexeddb). Bind Node's native Blob/File and a compatible FormData in the browser-like
// environment. Server tests keep Node's native FormData so multipart serialisation works.
if (typeof window !== 'undefined') {
  Object.assign(globalThis, { Blob: NodeBlob, File: NodeFile, FormData: TestFormData });
  Object.assign(window, { Blob: NodeBlob, File: NodeFile, FormData: TestFormData });
}

beforeEach(async () => {
  if (!db.isOpen()) {
    await db.open();
  }
  await Promise.all([
    db.images.clear(),
    db.editingSessions.clear(),
    db.editingTurns.clear(),
    db.sessionImages.clear(),
    db.sessionLayers.clear(),
    db.svgProjects.clear(),
    db.productProfiles.clear(),
    db.profileImages.clear(),
  ]);
  if (typeof window !== 'undefined') {
    window.localStorage.clear();
  }
});

afterEach(() => {
  cleanup();
});

/**
 * jsdom ships a canvas element without a 2D context. A deterministic no-op context keeps
 * canvas-based components testable and stops the "getContext() not implemented" noise.
 * Tests that need to assert drawing still spy on `getContext` themselves.
 */
const noop = () => {};
const canvasContext = {
  canvas: null as HTMLCanvasElement | null,
  save: noop,
  restore: noop,
  beginPath: noop,
  closePath: noop,
  moveTo: noop,
  lineTo: noop,
  arc: noop,
  rect: noop,
  fill: noop,
  stroke: noop,
  clip: noop,
  clearRect: noop,
  fillRect: noop,
  strokeRect: noop,
  drawImage: noop,
  measureText: () => ({ width: 0 }),
  createLinearGradient: () => ({ addColorStop: noop }),
  getImageData: (_x: number, _y: number, width: number, height: number) => ({
    data: new Uint8ClampedArray(Math.max(1, width * height * 4)),
    width,
    height,
    colorSpace: 'srgb' as const,
  }),
  putImageData: noop,
  globalAlpha: 1,
  globalCompositeOperation: 'source-over',
  lineCap: 'butt',
  lineJoin: 'miter',
  lineWidth: 1,
  strokeStyle: '#000000',
  fillStyle: '#000000',
  font: '10px sans-serif',
  textAlign: 'start',
  textBaseline: 'alphabetic',
  imageSmoothingEnabled: true,
  imageSmoothingQuality: 'low',
};

if (typeof HTMLCanvasElement !== 'undefined') {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: function getContext(this: HTMLCanvasElement) {
      return Object.assign(Object.create(Object.getPrototypeOf(canvasContext)), canvasContext, { canvas: this });
    },
  });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
    configurable: true,
    value: () => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value: function toBlob(callback: BlobCallback) {
      callback(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }));
    },
  });
}
