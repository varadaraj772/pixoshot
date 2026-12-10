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

Object.assign(globalThis, { Blob: NodeBlob, File: NodeFile, FormData: TestFormData });
if (typeof window !== 'undefined') {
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
