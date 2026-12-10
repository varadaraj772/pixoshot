import type { AspectRatio, ProviderId, ResolutionTier } from './providers';

export type SessionStatus = 'active' | 'expired' | 'archived';

export type GenerationLifecycleState =
  | 'idle'
  | 'preparing'
  | 'uploading_references'
  | 'generating'
  | 'processing_response'
  | 'completed'
  | 'failed'
  | 'recoverable';

export type MaskMode = 'binary' | 'visual_annotation';

export interface TurnSettings {
  aspectRatio: AspectRatio | string;
  resolution: ResolutionTier | string;
  outputMimeType?: string;
  maskMode?: MaskMode | null;
  transparentBackground?: boolean;
}

export interface EditingSession {
  id: string;
  title: string;
  providerId: ProviderId;
  modelId: string;
  createdAt: number;
  updatedAt: number;
  currentInteractionId: string | null;
  activeImageId: string | null;
  originalImageId: string | null;
  profileId: string | null;
  status: SessionStatus;
}

export interface EditingTurn {
  id: string;
  sessionId: string;
  sequenceNumber: number;
  instruction: string;
  generatedImageId: string | null;
  providerInteractionId: string | null;
  settings: TurnSettings;
  timestamp: number;
  error: string | null;
  errorCode: string | null;
}

export type SessionImageRole = 'original' | 'generated' | 'reference';

export interface SessionImage {
  id: string;
  sessionId: string;
  turnId: string | null;
  blob: Blob;
  mimeType: string;
  width: number | null;
  height: number | null;
  createdAt: number;
  role: SessionImageRole;
  name: string;
}

export interface InteractionMetadata {
  interactionId: string | null;
  modelId: string;
  provider: ProviderId;
  outputText: string | null;
}

export interface CreateSessionApiResponse {
  success: boolean;
  session: {
    id: string;
    title: string;
    model_id: string;
    provider: ProviderId;
    supports_multi_turn: boolean;
    max_reference_images: number | null;
    status: string;
    created_at: string;
  };
}

export interface TurnAssetPayload {
  id: string;
  url: string;
  mime_type: string;
  width: number | null;
  height: number | null;
}

export interface ExecuteTurnApiResponse {
  success: boolean;
  session_id: string;
  interaction_id: string | null;
  model_id: string;
  provider: ProviderId;
  output_text: string | null;
  assets: TurnAssetPayload[];
  code?: string;
  detail?: string;
}
