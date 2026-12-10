"""OpenAI Images API provider adapter."""

from __future__ import annotations

import base64

import httpx

from .base import (
    GeneratedAsset,
    GenerationRequest,
    GenerationResult,
    ModelAdapter,
    ProviderAdapterError,
)

OPENAI_SIZE_BY_ASPECT_RATIO = {
    "1:1": "1024x1024",
    "3:2": "1536x1024",
    "2:3": "1024x1536",
}


class OpenAIAdapter(ModelAdapter):
    """Adapter for OpenAI GPT Image models."""

    provider = "openai"

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        size = OPENAI_SIZE_BY_ASPECT_RATIO.get(request.aspect_ratio, "1024x1024")
        normalized_quality = (
            request.quality if request.quality in {"low", "medium", "high"} else "high"
        )
        ext = "png" if "png" in (request.mime_type or "") else "jpg"

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    "https://api.openai.com/v1/images/edits",
                    headers={"Authorization": f"Bearer {request.api_key}"},
                    data={
                        "model": request.model.api_model_id,
                        "prompt": request.prompt,
                        "size": size,
                        "quality": normalized_quality,
                    },
                    files=[
                        (
                            "image[]",
                            (f"product.{ext}", request.image_bytes, request.mime_type or "image/jpeg"),
                        )
                    ],
                )
        except httpx.TimeoutException as exc:
            raise ProviderAdapterError(
                "OpenAI Images API request timed out",
                provider="openai",
                status_code=504,
                retryable=True,
            ) from exc
        except httpx.HTTPError as exc:
            raise ProviderAdapterError(
                f"OpenAI Images API transport error: {exc}",
                provider="openai",
                status_code=502,
                retryable=True,
            ) from exc

        if response.is_error:
            status = 401 if response.status_code in {401, 403} else 429 if response.status_code == 429 else 502
            raise ProviderAdapterError(
                f"OpenAI Images API error ({response.status_code}): {response.text[:300]}",
                provider="openai",
                status_code=status,
                retryable=response.status_code in {429, 500, 502, 503, 504},
            )

        payload = response.json()
        items = payload.get("data") or []
        if not items or not items[0].get("b64_json"):
            raise ProviderAdapterError(
                "OpenAI Images API did not return image data",
                provider="openai",
                status_code=502,
            )

        out_bytes = base64.b64decode(items[0]["b64_json"])
        return GenerationResult(
            assets=[GeneratedAsset(data=out_bytes, mime_type="image/png")],
            provider=self.provider,
            model_id=request.model.id,
            api_model_id=request.model.api_model_id,
        )
