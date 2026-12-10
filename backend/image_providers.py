"""Backward-compatible facade delegating to backend/adapters/."""

from __future__ import annotations

import os
from typing import Optional, Tuple

from adapters import (
    GenerationRequest,
    get_adapter_for_model,
    resolve_model,
)


def get_provider_for_model(model: str) -> str:
    return resolve_model(model).provider


def get_server_api_key(provider: str) -> Optional[str]:
    env_var = {
        "gemini": "GOOGLE_AI_API_KEY",
        "openai": "OPENAI_API_KEY",
        "bfl": "BFL_API_KEY",
    }.get(provider)
    if not env_var:
        return None
    value = (os.getenv(env_var) or "").strip()
    if not value or value.startswith("your_"):
        return None
    return value


async def generate_image_with_provider(
    *,
    model: str,
    api_key: str,
    prompt: str,
    image_bytes: bytes,
    mime_type: str,
    aspect_ratio: str,
    resolution: str,
    quality: str,
    output_mime_type: Optional[str] = None,
) -> Tuple[bytes, str]:
    """Dispatch image-to-image generation through the centralized adapter layer."""
    definition, adapter = get_adapter_for_model(model)
    result = await adapter.generate(
        GenerationRequest(
            model=definition,
            api_key=api_key,
            prompt=prompt,
            image_bytes=image_bytes,
            mime_type=mime_type,
            aspect_ratio=aspect_ratio,
            resolution=resolution,
            quality=quality,
            output_mime_type=output_mime_type,
        )
    )
    first = result.assets[0]
    return first.data, first.mime_type
