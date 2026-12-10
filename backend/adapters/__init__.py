"""Centralized model registry and provider adapter package."""

from .base import (
    GeneratedAsset,
    GenerationRequest,
    GenerationResult,
    ModelAdapter,
    ProviderAdapterError,
    ModelDefinition,
    ModelStatus,
    ProviderId,
    ReferenceImageInput,
)
from .registry import (
    DEFAULT_MODEL_ID,
    MODEL_ALIASES,
    MODEL_REGISTRY,
    get_adapter_for_model,
    get_adapter_for_provider,
    get_target_dimensions,
    list_public_models,
    resolve_model,
)

__all__ = [
    "DEFAULT_MODEL_ID",
    "GeneratedAsset",
    "GenerationRequest",
    "GenerationResult",
    "MODEL_ALIASES",
    "MODEL_REGISTRY",
    "ModelAdapter",
    "ModelDefinition",
    "ModelStatus",
    "ProviderAdapterError",
    "ProviderId",
    "ReferenceImageInput",
    "get_adapter_for_model",
    "get_adapter_for_provider",
    "get_target_dimensions",
    "list_public_models",
    "resolve_model",
]
