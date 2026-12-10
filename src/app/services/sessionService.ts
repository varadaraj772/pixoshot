import { db, dataUrlToBlob } from '../lib/dexie';
import { getApiBaseUrl } from '../lib/config';
import type { ProviderId } from '../../types/providers';
import type {
  CreateSessionApiResponse,
  EditingSession,
  EditingTurn,
  ExecuteTurnApiResponse,
  MaskMode,
  SessionImage,
  TurnSettings,
} from '../../types/sessions';

export class SessionApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function createLocalSession(params: {
  title: string;
  modelId: string;
  providerId: ProviderId;
  profileId?: string | null;
  originalFile?: File | null;
}): Promise<EditingSession> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/v2/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: params.modelId, title: params.title }),
  });

  const payload: unknown = await response.json();
  if (!response.ok) {
    const detail =
      payload && typeof payload === 'object' && 'detail' in payload
        ? String((payload as { detail?: unknown }).detail || 'Failed to create session')
        : 'Failed to create session';
    throw new SessionApiError(detail, response.status);
  }

  const parsed = payload as CreateSessionApiResponse;
  const sessionId = parsed.session?.id || makeId('sess');
  const now = Date.now();

  let originalImageId: string | null = null;
  if (params.originalFile) {
    originalImageId = makeId('simg');
    const sessionImg: SessionImage = {
      id: originalImageId,
      sessionId,
      turnId: null,
      blob: params.originalFile,
      mimeType: params.originalFile.type || 'image/jpeg',
      width: null,
      height: null,
      createdAt: now,
      role: 'original',
      name: params.originalFile.name,
    };
    await db.sessionImages.put(sessionImg);
  }

  const session: EditingSession = {
    id: sessionId,
    title: parsed.session?.title || params.title || 'Untitled Editing Session',
    providerId: parsed.session?.provider || params.providerId,
    modelId: parsed.session?.model_id || params.modelId,
    createdAt: now,
    updatedAt: now,
    currentInteractionId: null,
    activeImageId: originalImageId,
    originalImageId,
    profileId: params.profileId ?? null,
    status: 'active',
  };

  await db.editingSessions.put(session);
  return session;
}

export async function listLocalSessions(): Promise<EditingSession[]> {
  return db.editingSessions.orderBy('updatedAt').reverse().toArray();
}

export async function getLocalSessionBundle(sessionId: string): Promise<{
  session: EditingSession | undefined;
  turns: EditingTurn[];
  images: SessionImage[];
}> {
  const [session, turns, images] = await Promise.all([
    db.editingSessions.get(sessionId),
    db.editingTurns.where('sessionId').equals(sessionId).sortBy('sequenceNumber'),
    db.sessionImages.where('sessionId').equals(sessionId).sortBy('createdAt'),
  ]);
  return { session, turns, images };
}

export async function executeSessionTurn(params: {
  session: EditingSession;
  instruction: string;
  settings: TurnSettings;
  primaryImage?: Blob | null;
  primaryImageName?: string;
  maskBlob?: Blob | null;
  maskMode?: MaskMode | null;
  referenceBlobs?: Array<{ blob: Blob; name: string }>;
  previousInteractionId?: string | null;
  signal?: AbortSignal;
}): Promise<{
  turn: EditingTurn;
  generatedImage: SessionImage;
  updatedSession: EditingSession;
}> {
  const existingTurns = await db.editingTurns
    .where('sessionId')
    .equals(params.session.id)
    .sortBy('sequenceNumber');
  const nextSeq = (existingTurns[existingTurns.length - 1]?.sequenceNumber ?? 0) + 1;
  const turnId = makeId('turn');
  const now = Date.now();

  const formData = new FormData();
  formData.append('prompt', params.instruction);
  formData.append('model', params.session.modelId);
  formData.append('aspect_ratio', params.settings.aspectRatio || '1:1');
  formData.append('resolution', params.settings.resolution || '1K');
  formData.append(
    'output_mime_type',
    params.settings.transparentBackground ? 'image/png' : params.settings.outputMimeType || 'image/png'
  );
  if (params.settings.transparentBackground) {
    formData.append('transparent_background', 'true');
  }

  if (params.previousInteractionId) {
    formData.append('previous_interaction_id', params.previousInteractionId);
  }
  if (params.primaryImage) {
    formData.append(
      'image',
      params.primaryImage,
      params.primaryImageName || 'source.png'
    );
  }
  if (params.maskBlob && params.maskMode) {
    formData.append('mask_mode', params.maskMode);
    formData.append('mask', params.maskBlob, 'mask.png');
  }
  for (const ref of params.referenceBlobs || []) {
    formData.append('references', ref.blob, ref.name || 'reference.png');
  }

  const response = await fetch(
    `${getApiBaseUrl()}/api/v2/sessions/${params.session.id}/turns`,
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

    const failedTurn: EditingTurn = {
      id: turnId,
      sessionId: params.session.id,
      sequenceNumber: nextSeq,
      instruction: params.instruction,
      generatedImageId: null,
      providerInteractionId: params.previousInteractionId ?? null,
      settings: params.settings,
      timestamp: now,
      error: detail,
      errorCode: code ?? null,
    };
    await db.editingTurns.put(failedTurn);

    if (response.status === 410 || code === 'INTERACTION_EXPIRED') {
      await db.editingSessions.update(params.session.id, {
        status: 'expired',
        currentInteractionId: null,
        updatedAt: Date.now(),
      });
    }

    throw new SessionApiError(detail, response.status, code);
  }

  const data = raw as ExecuteTurnApiResponse;
  const firstAsset = data.assets?.[0];
  if (!data.success || !firstAsset) {
    throw new SessionApiError('Provider did not return an image asset.', 502);
  }

  const blob = await dataUrlToBlob(firstAsset.url);
  const imageId = firstAsset.id || makeId('simg');
  const generatedImage: SessionImage = {
    id: imageId,
    sessionId: params.session.id,
    turnId,
    blob,
    mimeType: firstAsset.mime_type || blob.type || 'image/png',
    width: firstAsset.width ?? null,
    height: firstAsset.height ?? null,
    createdAt: Date.now(),
    role: 'generated',
    name: `turn_${nextSeq}.png`,
  };

  const turn: EditingTurn = {
    id: turnId,
    sessionId: params.session.id,
    sequenceNumber: nextSeq,
    instruction: params.instruction,
    generatedImageId: imageId,
    providerInteractionId: data.interaction_id ?? null,
    settings: params.settings,
    timestamp: now,
    error: null,
    errorCode: null,
  };

  const updatedSession: EditingSession = {
    ...params.session,
    currentInteractionId: data.interaction_id ?? params.session.currentInteractionId,
    activeImageId: imageId,
    status: 'active',
    updatedAt: Date.now(),
  };

  await db.transaction(
    'rw',
    [db.sessionImages, db.editingTurns, db.editingSessions],
    async () => {
      await db.sessionImages.put(generatedImage);
      await db.editingTurns.put(turn);
      await db.editingSessions.put(updatedSession);
    }
  );

  return { turn, generatedImage, updatedSession };
}

export async function deleteLocalSession(sessionId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.editingSessions, db.editingTurns, db.sessionImages],
    async () => {
      await db.sessionImages.where('sessionId').equals(sessionId).delete();
      await db.editingTurns.where('sessionId').equals(sessionId).delete();
      await db.editingSessions.delete(sessionId);
    }
  );
}
