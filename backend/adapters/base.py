"""Base contracts for Pixoshot's centralized model registry and provider adapters."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field

ProviderId = Literal["gemini", "openai", "bfl"]
ModelStatus = Literal["available", "experimental", "deprecated", "unavailable"]


class ProviderAdapterError(RuntimeError):
    """Normalized error raised by provider adapters."""

    def __init__(
        self,
        message: str,
        *,
        provider: str,
        status_code: int = 502,
        retryable: bool = False,
        interaction_expired: bool = False,
    ) -> None:
        super().__init__(message)
        self.provider = provider
        self.status_code = status_code
        self.retryable = retryable
        self.interaction_expired = interaction_expired


class ModelDefinition(BaseModel):
    """Authoritative metadata for a single registered image model."""

    id: str
    provider: ProviderId
    api_model_id: str
    name: str
    description: str
    capabilities: List[str] = Field(default_factory=list)
    supported_resolutions: List[str]
    supported_aspect_ratios: List[str]
    max_reference_images: Optional[int] = None
    supports_transparency: bool = False
    supports_image_editing: bool = True
    supports_multi_turn: bool = False
    status: ModelStatus = "available"
    dimensions_by_resolution: Dict[str, Dict[str, List[int]]] = Field(default_factory=dict)


class ReferenceImageInput(BaseModel):
    """Additional reference image input for multi-reference generation."""

    data: bytes
    mime_type: str = "image/jpeg"
    name: Optional[str] = None


class GenerationRequest(BaseModel):
    """Provider-independent image generation/editing request."""

    model: ModelDefinition
    api_key: str
    prompt: str
    image_bytes: Optional[bytes] = None
    mime_type: str = "image/jpeg"
    reference_images: List[ReferenceImageInput] = Field(default_factory=list)
    previous_interaction_id: Optional[str] = None
    multi_turn: bool = False
    aspect_ratio: str = "1:1"
    resolution: str = "1K"
    quality: str = "high"
    output_mime_type: Optional[str] = None


class GeneratedAsset(BaseModel):
    """Normalized single image output from a provider adapter."""

    data: bytes
    mime_type: str = "image/png"


class GenerationResult(BaseModel):
    """Normalized response returned by a provider adapter."""

    assets: List[GeneratedAsset]
    provider: ProviderId
    model_id: str
    api_model_id: str
    interaction_id: Optional[str] = None
    output_text: Optional[str] = None


class ModelAdapter(ABC):
    """Abstract base class for all image-generation provider adapters."""

    provider: ProviderId

    @abstractmethod
    async def generate(self, request: GenerationRequest) -> GenerationResult:
        """Execute an image generation or editing request."""
        raise NotImplementedError
