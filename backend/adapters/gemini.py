"""Google Gemini / Nano Banana provider adapter (single-turn and Interactions API multi-turn)."""

from __future__ import annotations

import asyncio
import base64
from typing import Any, Dict, List, Optional, Tuple

from google import genai
from google.genai import types

from .base import (
    GeneratedAsset,
    GenerationRequest,
    GenerationResult,
    ModelAdapter,
    ProviderAdapterError,
)


def _validate_reference_count(request: GenerationRequest) -> None:
    total_refs = (1 if request.image_bytes else 0) + len(request.reference_images)
    max_refs = request.model.max_reference_images
    if max_refs is not None and total_refs > max_refs:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' supports at most {max_refs} reference images, got {total_refs}.",
            provider="gemini",
            status_code=400,
        )


def _normalize_gemini_exception(exc: Exception) -> ProviderAdapterError:
    message = str(exc)
    lower = message.lower()
    if "interaction" in lower and any(
        token in lower for token in ("not found", "expired", "404", "does not exist", "invalid")
    ):
        return ProviderAdapterError(
            f"Gemini interaction expired or not found: {message[:280]}",
            provider="gemini",
            status_code=410,
            interaction_expired=True,
        )
    if "api key" in lower or "permission_denied" in lower or "403" in lower or "401" in lower:
        return ProviderAdapterError(
            f"Gemini authentication or billing error: {message[:280]}",
            provider="gemini",
            status_code=401,
        )
    if "429" in lower or "resource_exhausted" in lower:
        return ProviderAdapterError(
            f"Gemini rate limit or quota exceeded: {message[:280]}",
            provider="gemini",
            status_code=429,
            retryable=True,
        )
    return ProviderAdapterError(
        f"Gemini generation failed: {message[:280]}",
        provider="gemini",
        status_code=502,
    )


def _generate_gemini_sync(request: GenerationRequest) -> Tuple[bytes, str]:
    _validate_reference_count(request)
    try:
        client = genai.Client(api_key=request.api_key)
        contents: List[Any] = [request.prompt]
        if request.image_bytes:
            contents.append(
                types.Part.from_bytes(
                    data=request.image_bytes,
                    mime_type=request.mime_type or "image/jpeg",
                )
            )
        for ref in request.reference_images:
            contents.append(
                types.Part.from_bytes(
                    data=ref.data,
                    mime_type=ref.mime_type or "image/jpeg",
                )
            )

        config_kwargs: Dict[str, Any] = {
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
            contents=contents,
            config=config,
        )
    except ProviderAdapterError:
        raise
    except Exception as exc:
        raise _normalize_gemini_exception(exc) from exc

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


def _extract_interaction_image(interaction: Any) -> Tuple[bytes, str]:
    output_image = getattr(interaction, "output_image", None)
    if output_image and getattr(output_image, "data", None):
        raw = output_image.data
        out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
        mime = getattr(output_image, "mime_type", None) or "image/png"
        return out_bytes, mime

    for step in getattr(interaction, "steps", None) or []:
        step_image = getattr(step, "output_image", None) or getattr(step, "image", None)
        if step_image and getattr(step_image, "data", None):
            raw = step_image.data
            out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
            mime = getattr(step_image, "mime_type", None) or "image/png"
            return out_bytes, mime

    raise ProviderAdapterError(
        "Gemini Interactions API did not return an image",
        provider="gemini",
        status_code=502,
    )


def _generate_interaction_sync(
    request: GenerationRequest,
) -> Tuple[bytes, str, Optional[str], Optional[str]]:
    if not request.model.supports_multi_turn:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support multi-turn Interactions API.",
            provider="gemini",
            status_code=400,
        )
    _validate_reference_count(request)

    input_items: List[Dict[str, Any]] = [{"type": "text", "text": request.prompt}]
    if request.image_bytes:
        input_items.append(
            {
                "type": "image",
                "mime_type": request.mime_type or "image/jpeg",
                "data": base64.b64encode(request.image_bytes).decode("utf-8"),
            }
        )
    for ref in request.reference_images:
        input_items.append(
            {
                "type": "image",
                "mime_type": ref.mime_type or "image/jpeg",
                "data": base64.b64encode(ref.data).decode("utf-8"),
            }
        )

    response_format: Dict[str, Any] = {
        "type": "image",
        "mime_type": request.output_mime_type or "image/png",
        "aspect_ratio": request.aspect_ratio,
        "image_size": request.resolution,
    }

    kwargs: Dict[str, Any] = {
        "model": request.model.api_model_id,
        "input": input_items,
        "response_format": response_format,
        "store": True,
    }
    if request.previous_interaction_id:
        kwargs["previous_interaction_id"] = request.previous_interaction_id

    try:
        client = genai.Client(api_key=request.api_key)
        interaction = client.interactions.create(**kwargs)
    except ProviderAdapterError:
        raise
    except Exception as exc:
        raise _normalize_gemini_exception(exc) from exc

    out_bytes, mime_type = _extract_interaction_image(interaction)
    interaction_id = getattr(interaction, "id", None)
    output_text = getattr(interaction, "output_text", None)
    return out_bytes, mime_type, interaction_id, output_text


class GeminiAdapter(ModelAdapter):
    """Adapter for Google Gemini / Nano Banana image models."""

    provider = "gemini"

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        if request.multi_turn or request.previous_interaction_id:
            out_bytes, mime_type, interaction_id, output_text = await asyncio.to_thread(
                _generate_interaction_sync, request
            )
            return GenerationResult(
                assets=[GeneratedAsset(data=out_bytes, mime_type=mime_type)],
                provider=self.provider,
                model_id=request.model.id,
                api_model_id=request.model.api_model_id,
                interaction_id=interaction_id,
                output_text=output_text,
            )

        out_bytes, mime_type = await asyncio.to_thread(_generate_gemini_sync, request)
        return GenerationResult(
            assets=[GeneratedAsset(data=out_bytes, mime_type=mime_type)],
            provider=self.provider,
            model_id=request.model.id,
            api_model_id=request.model.api_model_id,
        )
