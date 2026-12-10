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
    supports_binary_mask: bool = False
    supports_soft_mask: bool = False
    supports_layer_decomposition: bool = False
    supports_svg_layering: bool = False
    max_mask_resolution: Optional[str] = None
    max_mask_pixels: Optional[int] = None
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
    mask_bytes: Optional[bytes] = None
    mask_mode: Optional[Literal["binary", "visual_annotation"]] = None
    transparent_background: bool = False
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


class LayerMetadata(BaseModel):
    """Spatial and alpha metadata for a single decomposed layer."""

    width: int
    height: int
    has_alpha: bool
    offset_x: Optional[int] = None
    offset_y: Optional[int] = None
    alignment_mode: Literal[
        "full_canvas_registered",
        "explicit_offset",
        "unaligned_dimensions",
    ] = "full_canvas_registered"


class DecomposedLayer(BaseModel):
    """Single layer returned by native layer decomposition."""

    layer_id: str
    name: Optional[str] = None
    order: int
    data: bytes
    mime_type: str = "image/png"
    metadata: LayerMetadata


class DecompositionRequest(BaseModel):
    """Provider-independent layer decomposition request."""

    model: ModelDefinition
    api_key: str
    image_bytes: bytes
    mime_type: str = "image/png"
    instructions: Optional[str] = None
    target_layers: Optional[int] = None
    aspect_ratio: str = "1:1"
    resolution: str = "2K"
    thinking_level: Literal["low", "medium", "high"] = "high"
    previous_interaction_id: Optional[str] = None


class DecompositionResult(BaseModel):
    """Normalized multi-layer decomposition response."""

    layers: List[DecomposedLayer]
    provider: ProviderId
    model_id: str
    api_model_id: str
    canvas_width: int
    canvas_height: int
    alignment_guaranteed: bool
    alignment_note: str
    interaction_id: Optional[str] = None
    output_text: Optional[str] = None


class SvgLayerInfo(BaseModel):
    """Metadata for an extracted top-level SVG layer."""

    id: str
    name: str
    tag: str
    order: int
    editable_text: bool = False
    has_raster: bool = False


class SvgLayeringRequest(BaseModel):
    """Single-turn SVG layering request (Text-to-SVG or Image-to-SVG)."""

    model: ModelDefinition
    api_key: str
    prompt: Optional[str] = None
    image_bytes: Optional[bytes] = None
    mime_type: Optional[str] = None
    instructions: Optional[str] = None
    aspect_ratio: str = "1:1"
    resolution: str = "2K"


class SvgLayeringResult(BaseModel):
    """Normalized SVG layering result keeping sanitized SVG and PNG preview distinct."""

    svg_text: str
    png_preview_bytes: Optional[bytes] = None
    provider: ProviderId
    model_id: str
    api_model_id: str
    width: Optional[int] = None
    height: Optional[int] = None
    view_box: Optional[str] = None
    layers: List[SvgLayerInfo] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    output_text: Optional[str] = None


class ModelAdapter(ABC):
    """Abstract base class for all image-generation provider adapters."""

    provider: ProviderId

    @abstractmethod
    async def generate(self, request: GenerationRequest) -> GenerationResult:
        """Execute an image generation or editing request."""
        raise NotImplementedError

    async def decompose_layers(self, request: DecompositionRequest) -> DecompositionResult:
        """Decompose an image into aligned layers when supported by the provider."""
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support native layer decomposition.",
            provider=self.provider,
            status_code=400,
        )

    async def generate_svg_layers(self, request: SvgLayeringRequest) -> SvgLayeringResult:
        """Generate a sanitized editable layered SVG when supported by the provider."""
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support native editable SVG layering.",
            provider=self.provider,
            status_code=400,
        )
