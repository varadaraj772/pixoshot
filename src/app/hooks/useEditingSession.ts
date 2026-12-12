'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SessionApiError,
  createLocalSession,
  deleteLocalSession,
  executeSessionTurn,
  getLocalSessionBundle,
  listLocalSessions,
} from '../services/sessionService';
import type { ModelDefinition } from '../../types/providers';
import type { ReferenceImage } from '../../types/productProfiles';
import type {
  EditingSession,
  EditingTurn,
  GenerationLifecycleState,
  MaskMode,
  SessionImage,
  TurnSettings,
} from '../../types/sessions';

const ACTIVE_SESSION_STORAGE_KEY = 'pixoshot_active_session_id';

export interface UseEditingSessionReturn {
  sessions: EditingSession[];
  activeSession: EditingSession | null;
  turns: EditingTurn[];
  images: SessionImage[];
  lifecycle: GenerationLifecycleState;
  error: string | null;
  lastInstruction: string;
  selectSession: (sessionId: string) => Promise<void>;
  startSession: (params: {
    title: string;
    model: ModelDefinition;
    profileId?: string | null;
    originalFile?: File | null;
  }) => Promise<EditingSession>;
  submitTurn: (params: {
    instruction: string;
    settings: TurnSettings;
    references: ReferenceImage[];
    maskBlob?: Blob | null;
    maskMode?: MaskMode | null;
    forceNewInteraction?: boolean;
  }) => Promise<void>;
  cancelActiveTurn: () => void;
  removeSession: (sessionId: string) => Promise<void>;
  refreshSessions: () => Promise<void>;
}

export function useEditingSession(): UseEditingSessionReturn {
  const [sessions, setSessions] = useState<EditingSession[]>([]);
  const [activeSession, setActiveSession] = useState<EditingSession | null>(null);
  const [turns, setTurns] = useState<EditingTurn[]>([]);
  const [images, setImages] = useState<SessionImage[]>([]);
  const [lifecycle, setLifecycle] = useState<GenerationLifecycleState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [lastInstruction, setLastInstruction] = useState('');

  const inFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadBundle = useCallback(async (sessionId: string) => {
    const bundle = await getLocalSessionBundle(sessionId);
    if (!bundle.session) {
      setActiveSession(null);
      setTurns([]);
      setImages([]);
      return;
    }
    setActiveSession(bundle.session);
    setTurns(bundle.turns);
    setImages(bundle.images);
    if (bundle.session.status === 'expired') {
      setLifecycle('recoverable');
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, bundle.session.id);
    }
  }, []);

  const refreshSessions = useCallback(async () => {
    const list = await listLocalSessions();
    setSessions(list);
    if (typeof window !== 'undefined') {
      const savedId = localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      const target = list.find((s) => s.id === savedId) ?? list[0];
      if (target) {
        await loadBundle(target.id);
      }
    }
  }, [loadBundle]);

  useEffect(() => {
    // Defer the first IndexedDB read until after mount so it cannot delay the initial render.
    queueMicrotask(() => {
      void refreshSessions();
    });
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [refreshSessions]);

  const selectSession = useCallback(
    async (sessionId: string) => {
      setError(null);
      setLifecycle('idle');
      await loadBundle(sessionId);
    },
    [loadBundle]
  );

  const startSession = useCallback(
    async (params: {
      title: string;
      model: ModelDefinition;
      profileId?: string | null;
      originalFile?: File | null;
    }): Promise<EditingSession> => {
      setError(null);
      const created = await createLocalSession({
        title: params.title,
        modelId: params.model.id,
        providerId: params.model.provider,
        profileId: params.profileId,
        originalFile: params.originalFile,
      });
      await refreshSessions();
      await loadBundle(created.id);
      setLifecycle('idle');
      return created;
    },
    [loadBundle, refreshSessions]
  );

  const submitTurn = useCallback(
    async (params: {
      instruction: string;
      settings: TurnSettings;
      references: ReferenceImage[];
      maskBlob?: Blob | null;
      maskMode?: MaskMode | null;
      forceNewInteraction?: boolean;
    }) => {
      if (inFlightRef.current || !activeSession) return;
      const trimmed = params.instruction.trim();
      if (!trimmed) return;

      inFlightRef.current = true;
      setLastInstruction(trimmed);
      setError(null);
      setLifecycle('preparing');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        setLifecycle(params.references.length > 0 ? 'uploading_references' : 'generating');

        const activeImg =
          images.find((img) => img.id === activeSession.activeImageId) ??
          images.find((img) => img.id === activeSession.originalImageId);

        const usePreviousId =
          !params.forceNewInteraction && activeSession.status !== 'expired'
            ? activeSession.currentInteractionId
            : null;

        // Binary mask editing always requires the opaque base image + mask;
        // otherwise pass the current/original image when starting or recovering without an active interaction.
        const needsBaseImage =
          params.maskMode === 'binary' || !usePreviousId;
        const primaryImage = needsBaseImage && activeImg ? activeImg.blob : null;

        setLifecycle('generating');
        const result = await executeSessionTurn({
          session: activeSession,
          instruction: trimmed,
          settings: params.settings,
          primaryImage,
          primaryImageName: activeImg?.name,
          maskBlob: params.maskBlob,
          maskMode: params.maskMode,
          referenceBlobs: params.references.map((r) => ({ blob: r.blob, name: r.name })),
          previousInteractionId: usePreviousId,
          signal: controller.signal,
        });

        setLifecycle('processing_response');
        setActiveSession(result.updatedSession);
        await loadBundle(result.updatedSession.id);
        await refreshSessions();
        setLifecycle('completed');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setError('Generation cancelled.');
          setLifecycle('idle');
          return;
        }
        if (err instanceof SessionApiError && (err.status === 410 || err.code === 'INTERACTION_EXPIRED')) {
          setError(
            'Provider interaction context expired. Your local history is intact - retry to continue with a fresh provider context using your retained image.'
          );
          setLifecycle('recoverable');
          await loadBundle(activeSession.id);
          return;
        }
        const message = err instanceof Error ? err.message : 'Editing turn failed.';
        setError(message);
        setLifecycle('failed');
        await loadBundle(activeSession.id);
      } finally {
        inFlightRef.current = false;
        abortControllerRef.current = null;
      }
    },
    [activeSession, images, loadBundle, refreshSessions]
  );

  const cancelActiveTurn = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const removeSession = useCallback(
    async (sessionId: string) => {
      await deleteLocalSession(sessionId);
      if (typeof window !== 'undefined' && localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY) === sessionId) {
        localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
      if (activeSession?.id === sessionId) {
        setActiveSession(null);
        setTurns([]);
        setImages([]);
      }
      await refreshSessions();
    },
    [activeSession?.id, refreshSessions]
  );

  return {
    sessions,
    activeSession,
    turns,
    images,
    lifecycle,
    error,
    lastInstruction,
    selectSession,
    startSession,
    submitTurn,
    cancelActiveTurn,
    removeSession,
    refreshSessions,
  };
}
