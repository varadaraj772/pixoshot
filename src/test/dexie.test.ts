import Dexie, { type Table } from 'dexie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PixoshotDatabase, addImages, clearAllImages, db, deleteImage, updateImage } from '../app/lib/dexie';
import type { GeneratedImageRecord } from '../types/images';

describe('Dexie PixoshotDB initialization, v1->v2 migration, and transactions', () => {
  it('opens database with all expected v2 tables', async () => {
    await db.open();
    const tableNames = db.tables.map((t) => t.name).sort();
    expect(tableNames).toEqual([
      'editingSessions',
      'editingTurns',
      'images',
      'productProfiles',
      'profileImages',
      'sessionImages',
      'sessionLayers',
      'svgProjects',
    ]);
  });

  it('migrates a seeded v1 database to v2 without losing or duplicating records', async () => {
    const dbName = `PixoshotMigrationTest_${Date.now()}`;

    // 1. Seed a version(1) database with existing image records
    class LegacyV1Db extends Dexie {
      images!: Table<GeneratedImageRecord, string>;
      constructor() {
        super(dbName);
        this.version(1).stores({ images: 'id, createdAt' });
      }
    }

    const v1 = new LegacyV1Db();
    await v1.open();
    const legacyRecord: GeneratedImageRecord = {
      id: 'legacy_img_1',
      url: 'data:image/png;base64,iVBORw0KGgo=',
      template: 'ecommerce',
      resolution: '1K',
      isFavorite: true,
      createdAt: 1700000000000,
      timestamp: '2023-11-14T22:13:20.000Z',
    };
    await v1.images.put(legacyRecord);
    v1.close();

    // 2. Open the same database with v2 schema
    class MigratedV2Db extends Dexie {
      images!: Table<GeneratedImageRecord, string>;
      editingSessions!: Table<{ id: string; updatedAt: number; status: string }, string>;
      sessionImages!: Table<{ id: string; sessionId: string; blob: Blob; createdAt: number }, string>;

      constructor() {
        super(dbName);
        this.version(1).stores({ images: 'id, createdAt' });
        this.version(2).stores({
          images: 'id, createdAt',
          editingSessions: 'id, updatedAt, status',
          editingTurns: 'id, sessionId, sequenceNumber',
          sessionImages: 'id, sessionId, turnId, createdAt',
          productProfiles: 'id, updatedAt',
          profileImages: 'id, profileId, order',
        });
      }
    }

    const v2 = new MigratedV2Db();
    await v2.open();

    const survived = await v2.images.get('legacy_img_1');
    expect(survived).toBeDefined();
    expect(survived?.id).toBe('legacy_img_1');
    expect(survived?.template).toBe('ecommerce');
    expect(survived?.isFavorite).toBe(true);

    // 3. Verify new tables store and retrieve Blobs cleanly
    const blob = new Blob(['pixel-data'], { type: 'image/png' });
    await v2.editingSessions.put({ id: 's1', updatedAt: 100, status: 'active' });
    await v2.sessionImages.put({ id: 'si1', sessionId: 's1', blob, createdAt: 100 });

    const storedBlobRow = await v2.sessionImages.get('si1');
    expect(storedBlobRow?.blob).toBeInstanceOf(Blob);
    expect(storedBlobRow?.blob.size).toBe(10);

    // 4. Reopening does not duplicate records
    v2.close();
    await v2.open();
    expect(await v2.images.count()).toBe(1);
    expect(await v2.editingSessions.count()).toBe(1);

    v2.close();
    await Dexie.delete(dbName);
  });

  it('supports CRUD helpers and rolls back failed multi-table transactions', async () => {
    const img: GeneratedImageRecord = {
      id: 'img_crud_1',
      url: 'data:image/png;base64,AAA=',
      template: 'studio',
      resolution: '1K',
      isFavorite: false,
      createdAt: Date.now(),
      timestamp: new Date().toISOString(),
    };
    const addRes = await addImages([img]);
    expect(addRes.insertedCount).toBe(1);
    expect(await updateImage('img_crud_1', { isFavorite: true })).toBe(true);
    expect((await db.images.get('img_crud_1'))?.isFavorite).toBe(true);

    // Failed transaction should roll back both tables
    await expect(
      db.transaction('rw', [db.editingSessions, db.editingTurns], async () => {
        await db.editingSessions.put({
          id: 'tx_sess_fail',
          title: 'Rollback test',
          providerId: 'gemini',
          modelId: 'nano-banana-3',
          createdAt: 1,
          updatedAt: 1,
          currentInteractionId: null,
          activeImageId: null,
          originalImageId: null,
          profileId: null,
          status: 'active',
        });
        throw new Error('Simulated transaction failure');
      })
    ).rejects.toThrow('Simulated transaction failure');

    expect(await db.editingSessions.get('tx_sess_fail')).toBeUndefined();

    await deleteImage('img_crud_1');
    expect(await db.images.get('img_crud_1')).toBeUndefined();
    await clearAllImages();
    expect(await db.images.count()).toBe(0);
    expect(db).toBeInstanceOf(PixoshotDatabase);
  });
});

describe('image record migration and storage failures', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('migrates v4 snake_case image fields to camelCase', async () => {
    const dbName = `PixoshotV5Migration_${Date.now()}`;

    class LegacyV4Db extends Dexie {
      images!: Table<Record<string, unknown>, string>;
      constructor() {
        super(dbName);
        this.version(4).stores({
          images: 'id, createdAt',
          editingSessions: 'id, updatedAt, status',
          editingTurns: 'id, sessionId, sequenceNumber',
          sessionImages: 'id, sessionId, turnId, createdAt',
          sessionLayers: 'id, sessionId, sourceImageId, decompositionId, order, createdAt',
          svgProjects: 'id, sessionId, updatedAt, createdAt',
          productProfiles: 'id, updatedAt',
          profileImages: 'id, profileId, order',
        });
      }
    }

    const legacy = new LegacyV4Db();
    await legacy.open();
    await legacy.images.put({
      id: 'legacy_snake',
      url: 'data:image/png;base64,iVBORw0KGgo=',
      template: 'Amazon Main',
      resolution: '2000x2000',
      isFavorite: false,
      createdAt: 1700000000000,
      timestamp: '2023-11-14T22:13:20.000Z',
      aspect_ratio: '1:1',
      export_name: 'bottle_amazon_main.jpg',
      source_input_name: 'bottle.png',
      source_input_index: 2,
    });
    legacy.close();

    const migrated = new PixoshotDatabase(dbName);
    await migrated.open();
    const record = await migrated.images.get('legacy_snake');
    expect(record).toMatchObject({
      aspectRatio: '1:1',
      exportName: 'bottle_amazon_main.jpg',
      sourceImageName: 'bottle.png',
      sourceInputIndex: 2,
    });
    expect(record).not.toHaveProperty('aspect_ratio');
    expect(record).not.toHaveProperty('export_name');
    migrated.close();
    await Dexie.delete(dbName);
  });

  it('reports a quota failure instead of silently dropping a batch', async () => {
    vi.spyOn(db.images, 'bulkPut').mockRejectedValue(
      new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    );
    vi.spyOn(db.images, 'put').mockRejectedValue(
      new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    );

    const result = await addImages([
      {
        id: 'quota_img',
        url: 'data:image/png;base64,iVBORw0KGgo=',
        template: 'studio',
        resolution: '1K',
        isFavorite: false,
        timestamp: new Date().toISOString(),
      },
    ]);

    expect(result.error).toBe('quota');
    expect(result.failedCount).toBe(1);
    expect(result.insertedCount).toBe(0);
  });

  it('returns the inserted count on a normal save', async () => {
    const result = await addImages([
      {
        id: 'ok_img',
        url: 'data:image/png;base64,iVBORw0KGgo=',
        template: 'studio',
        resolution: '1K',
        isFavorite: false,
        timestamp: new Date().toISOString(),
      },
    ]);
    expect(result.insertedCount).toBe(1);
    expect(result.error).toBeUndefined();
    expect(await db.images.get('ok_img')).toBeDefined();
  });
});

describe('blob-backed image storage', () => {
  it('stores full images as Blobs when a thumbnail is available', async () => {
    const result = await addImages([
      {
        id: 'blob_img',
        url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        thumbUrl: 'data:image/jpeg;base64,AAAA',
        template: 'studio',
        resolution: '1K',
        isFavorite: false,
        timestamp: new Date().toISOString(),
      },
    ]);

    expect(result.insertedCount).toBe(1);
    const record = await db.images.get('blob_img');
    expect(record?.blob).toBeInstanceOf(Blob);
    expect(record?.url).toBeUndefined();
    expect(record?.thumbUrl).toBe('data:image/jpeg;base64,AAAA');
  });
});
