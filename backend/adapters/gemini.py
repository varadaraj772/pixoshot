"""Google Gemini / Nano Banana provider adapter."""

from __future__ import annotations

import asyncio
import base64
from typing import Tuple

from google import genai
from google.genai import types

from .base import (
    GeneratedAsset,
    GenerationRequest,
    GenerationResult,
    ModelAdapter,
    ProviderAdapterError,
)


def _generate_gemini_sync(request: GenerationRequest) -> Tuple[bytes, str]:
    try:
        client = genai.Client(api_key=request.api_key)
        image_part = types.Part.from_bytes(
            data=request.image_bytes,
            mime_type=request.mime_type or "image/jpeg",
        )
        config_kwargs: dict = {
            "response_modalities": ["TEXT", "IMAGE"],
            "image_config": types.ImageConfig(
                aspect_ratio=request.aspect_ratio,
                image_size=request.resolution,
            ),
        }
        if request.output_mime_type and request.model.supports_transparency:
            config_kwargs["response_mime_type"] = request.output_mime_type

        config = types.GenerateContentConfig(**config_kwargs)
        result = client.models.generate_content(
            model=request.model.api_model_id,
            contents=[request.prompt, image_part],
            config=config,
        )
    except Exception as exc:
        message = str(exc)
        lower = message.lower()
        if "api key" in lower or "permission_denied" in lower or "403" in lower:
            raise ProviderAdapterError(
                f"Gemini authentication or billing error: {message[:280]}",
                provider="gemini",
                status_code=401,
            ) from exc
        if "429" in lower or "resource_exhausted" in lower:
            raise ProviderAdapterError(
                f"Gemini rate limit or quota exceeded: {message[:280]}",
                provider="gemini",
                status_code=429,
                retryable=True,
            ) from exc
        raise ProviderAdapterError(
            f"Gemini generation failed: {message[:280]}",
            provider="gemini",
            status_code=502,
        ) from exc

    candidates = getattr(result, "candidates", None) or []
    for candidate in candidates:
        content = getattr(candidate, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            inline_data = getattr(part, "inline_data", None)
            if inline_data and getattr(inline_data, "data", None):
                raw = inline_data.data
                out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
                return out_bytes, getattr(inline_data, "mime_type", None) or "image/png"

    for part in getattr(result, "parts", None) or []:
        inline_data = getattr(part, "inline_data", None)
        if inline_data and getattr(inline_data, "data", None):
            raw = inline_data.data
            out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
            return out_bytes, getattr(inline_data, "mime_type", None) or "image/png"

    raise ProviderAdapterError("Gemini did not return an image", provider="gemini", status_code=502)


class GeminiAdapter(ModelAdapter):
    """Adapter for Google Gemini / Nano Banana image models."""

    provider = "gemini"

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        out_bytes, mime_type = await asyncio.to_thread(_generate_gemini_sync, request)
        return GenerationResult(
            assets=[GeneratedAsset(data=out_bytes, mime_type=mime_type)],
            provider=self.provider,
            model_id=request.model.id,
            api_model_id=request.model.api_model_id,
        )
