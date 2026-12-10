"""Authoritative model registry and adapter resolver."""

from __future__ import annotations

from typing import Dict, List, Optional, Tuple

from .base import ModelAdapter, ModelDefinition, ProviderId
from .bfl import BFLAdapter
from .gemini import GeminiAdapter
from .openai import OpenAIAdapter

_GEMINI_STANDARD_RATIOS = ["1:1", "4:5", "9:16", "3:4", "2:3", "16:9", "3:2", "4:3"]

_GEMINI_FLASH_DIMENSIONS: Dict[str, Dict[str, List[int]]] = {
    "512": {
        "1:1": [512, 512],
        "2:3": [424, 632],
        "3:2": [632, 424],
        "3:4": [448, 600],
        "4:3": [600, 448],
        "4:5": [464, 576],
        "9:16": [384, 688],
        "16:9": [688, 384],
    },
    "1K": {
        "1:1": [1024, 1024],
        "2:3": [848, 1264],
        "3:2": [1264, 848],
        "3:4": [896, 1200],
        "4:3": [1200, 896],
        "4:5": [928, 1152],
        "9:16": [768, 1376],
        "16:9": [1376, 768],
    },
    "2K": {
        "1:1": [2048, 2048],
        "2:3": [1696, 2528],
        "3:2": [2528, 1696],
        "3:4": [1792, 2400],
        "4:3": [2400, 1792],
        "4:5": [1856, 2304],
        "9:16": [1536, 2752],
        "16:9": [2752, 1536],
    },
    "4K": {
        "1:1": [4096, 4096],
        "2:3": [3392, 5056],
        "3:2": [5056, 3392],
        "3:4": [3584, 4800],
        "4:3": [4800, 3584],
        "4:5": [3712, 4608],
        "9:16": [3072, 5504],
        "16:9": [5504, 3072],
    },
}

_GEMINI_PRO_DIMENSIONS: Dict[str, Dict[str, List[int]]] = {
    "1K": _GEMINI_FLASH_DIMENSIONS["1K"],
    "2K": _GEMINI_FLASH_DIMENSIONS["2K"],
    "4K": _GEMINI_FLASH_DIMENSIONS["4K"],
}

MODEL_REGISTRY: Dict[str, ModelDefinition] = {
    "nano-banana-3": ModelDefinition(
        id="nano-banana-3",
        provider="gemini",
        api_model_id="gemini-nano-banana-3",
        name="Nano Banana 3",
        description="Flagship Gemini 3 image model, up to 4K",
        capabilities=[
            "image_generation",
            "image_editing",
            "transparency",
            "binary_mask",
            "soft_mask",
            "layer_decomposition",
            "svg_layering",
        ],
        supported_resolutions=["1K", "2K", "4K"],
        supported_aspect_ratios=_GEMINI_STANDARD_RATIOS,
        max_reference_images=14,
        supports_transparency=True,
        supports_image_editing=True,
        supports_multi_turn=True,
        supports_binary_mask=True,
        supports_soft_mask=True,
        supports_layer_decomposition=True,
        supports_svg_layering=True,
        max_mask_resolution="2K",
        max_mask_pixels=4_200_000,
        status="available",
        dimensions_by_resolution=_GEMINI_PRO_DIMENSIONS,
    ),
    "gemini-3.1-flash-image-preview": ModelDefinition(
        id="gemini-3.1-flash-image-preview",
        provider="gemini",
        api_model_id="gemini-3.1-flash-image-preview",
        name="Nano Banana 2 (Legacy)",
        description="Fast Gemini Flash image preview, up to 4K",
        capabilities=["image_generation", "image_editing"],
        supported_resolutions=["512", "1K", "2K", "4K"],
        supported_aspect_ratios=_GEMINI_STANDARD_RATIOS,
        max_reference_images=None,
        supports_transparency=False,
        supports_image_editing=True,
        supports_multi_turn=False,
        status="deprecated",
        dimensions_by_resolution=_GEMINI_FLASH_DIMENSIONS,
    ),
    "gemini-3-pro-image-preview": ModelDefinition(
        id="gemini-3-pro-image-preview",
        provider="gemini",
        api_model_id="gemini-3-pro-image-preview",
        name="Nano Banana Pro",
        description="High detail Gemini Pro image model, up to 4K",
        capabilities=["image_generation", "image_editing"],
        supported_resolutions=["1K", "2K", "4K"],
        supported_aspect_ratios=_GEMINI_STANDARD_RATIOS,
        max_reference_images=None,
        supports_transparency=False,
        supports_image_editing=True,
        supports_multi_turn=False,
        status="available",
        dimensions_by_resolution=_GEMINI_PRO_DIMENSIONS,
    ),
    "flux-2-pro": ModelDefinition(
        id="flux-2-pro",
        provider="bfl",
        api_model_id="flux-2-pro",
        name="FLUX.2 Pro",
        description="Photorealism, 1K/2K",
        capabilities=["image_generation", "image_editing"],
        supported_resolutions=["1K", "2K"],
        supported_aspect_ratios=_GEMINI_STANDARD_RATIOS,
        max_reference_images=1,
        supports_transparency=False,
        supports_image_editing=True,
        supports_multi_turn=False,
        status="available",
    ),
    "gpt-image-1": ModelDefinition(
        id="gpt-image-1",
        provider="openai",
        api_model_id="gpt-image-1",
        name="GPT Image 1",
        description="OpenAI, 1K",
        capabilities=["image_generation", "image_editing"],
        supported_resolutions=["1K"],
        supported_aspect_ratios=["1:1", "3:2", "2:3"],
        max_reference_images=1,
        supports_transparency=False,
        supports_image_editing=True,
        supports_multi_turn=False,
        status="available",
    ),
}

MODEL_ALIASES: Dict[str, str] = {
    "gemini-nano-banana-3": "nano-banana-3",
}

DEFAULT_MODEL_ID = "nano-banana-3"

_ADAPTERS: Dict[ProviderId, ModelAdapter] = {
    "gemini": GeminiAdapter(),
    "openai": OpenAIAdapter(),
    "bfl": BFLAdapter(),
}


def resolve_model(model_id: str) -> ModelDefinition:
    """Resolve an internal model ID or alias to its authoritative ModelDefinition."""
    key = str(model_id or "").strip()
    canonical_id = MODEL_ALIASES.get(key, key)
    definition = MODEL_REGISTRY.get(canonical_id)
    if not definition:
        raise ValueError(
            f"Unsupported model '{model_id}'. Allowed values: {', '.join(sorted(MODEL_REGISTRY.keys()))}"
        )
    if definition.status == "unavailable":
        raise ValueError(f"Model '{definition.id}' is currently unavailable.")
    return definition


def get_adapter_for_provider(provider: ProviderId) -> ModelAdapter:
    adapter = _ADAPTERS.get(provider)
    if not adapter:
        raise ValueError(f"Unsupported provider '{provider}'")
    return adapter


def get_adapter_for_model(model_id: str) -> Tuple[ModelDefinition, ModelAdapter]:
    definition = resolve_model(model_id)
    adapter = get_adapter_for_provider(definition.provider)
    return definition, adapter


def list_public_models(include_deprecated: bool = True) -> List[dict]:
    """Serialize registry entries for GET /api/v2/models without internal dimension tables."""
    items: List[dict] = []
    for model in MODEL_REGISTRY.values():
        if not include_deprecated and model.status == "deprecated":
            continue
        items.append(model.model_dump(exclude={"dimensions_by_resolution"}))
    return items


def get_target_dimensions(
    model_id: str,
    resolution: str,
    aspect_ratio: str,
) -> Optional[Tuple[int, int]]:
    try:
        definition = resolve_model(model_id)
    except ValueError:
        return None
    dims = definition.dimensions_by_resolution.get(resolution.strip().upper(), {}).get(
        aspect_ratio.strip()
    )
    if dims and len(dims) == 2:
        return int(dims[0]), int(dims[1])
    return None
