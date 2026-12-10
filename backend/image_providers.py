"""Unified image-to-image provider clients for Gemini, OpenAI, and Black Forest Labs."""

from __future__ import annotations

import asyncio
import base64
import os
import time
from typing import Optional, Tuple

import httpx
from google import genai
from google.genai import types

MODEL_PROVIDERS = {
    "gemini-3.1-flash-image-preview": "gemini",
    "gemini-3-pro-image-preview": "gemini",
    "gpt-image-1": "openai",
    "flux-2-pro": "bfl",
}

OPENAI_SIZE_BY_ASPECT_RATIO = {
    "1:1": "1024x1024",
    "3:2": "1536x1024",
    "2:3": "1024x1536",
}


def get_provider_for_model(model: str) -> str:
    provider = MODEL_PROVIDERS.get(model)
    if not provider:
        raise ValueError(f"Unsupported model '{model}'")
    return provider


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


def _generate_gemini(
    *,
    model: str,
    api_key: str,
    prompt: str,
    image_bytes: bytes,
    mime_type: str,
    aspect_ratio: str,
    resolution: str,
) -> Tuple[bytes, str]:
    client = genai.Client(api_key=api_key)
    image_part = types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
    config = types.GenerateContentConfig(
        response_modalities=["TEXT", "IMAGE"],
        image_config=types.ImageConfig(
            aspect_ratio=aspect_ratio,
            image_size=resolution,
        ),
    )
    result = client.models.generate_content(
        model=model,
        contents=[prompt, image_part],
        config=config,
    )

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

    raise RuntimeError("Gemini did not return an image")


async def _generate_openai(
    *,
    model: str,
    api_key: str,
    prompt: str,
    image_bytes: bytes,
    mime_type: str,
    aspect_ratio: str,
    quality: str,
) -> Tuple[bytes, str]:
    size = OPENAI_SIZE_BY_ASPECT_RATIO.get(aspect_ratio, "1024x1024")
    normalized_quality = quality if quality in {"low", "medium", "high"} else "high"
    ext = "png" if "png" in (mime_type or "") else "jpg"

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            "https://api.openai.com/v1/images/edits",
            headers={"Authorization": f"Bearer {api_key}"},
            data={
                "model": model,
                "prompt": prompt,
                "size": size,
                "quality": normalized_quality,
            },
            files=[("image[]", (f"product.{ext}", image_bytes, mime_type or "image/jpeg"))],
        )
    if response.is_error:
        raise RuntimeError(f"OpenAI Images API error ({response.status_code}): {response.text[:300]}")

    payload = response.json()
    items = payload.get("data") or []
    if not items or not items[0].get("b64_json"):
        raise RuntimeError("OpenAI Images API did not return image data")
    return base64.b64decode(items[0]["b64_json"]), "image/png"


async def _generate_bfl(
    *,
    model: str,
    api_key: str,
    prompt: str,
    image_bytes: bytes,
    aspect_ratio: str,
) -> Tuple[bytes, str]:
    image_b64 = base64.b64encode(image_bytes).decode("utf-8")
    async with httpx.AsyncClient(timeout=60.0) as client:
        submit = await client.post(
            f"https://api.bfl.ai/v1/{model}",
            headers={"x-key": api_key, "Content-Type": "application/json"},
            json={
                "prompt": prompt,
                "input_image": image_b64,
                "aspect_ratio": aspect_ratio,
            },
        )
        if submit.is_error:
            raise RuntimeError(f"BFL API error ({submit.status_code}): {submit.text[:300]}")

        submit_data = submit.json()
        polling_url = submit_data.get("polling_url")
        if not polling_url:
            raise RuntimeError("BFL API did not return polling_url")

        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            await asyncio.sleep(0.75)
            poll = await client.get(polling_url, headers={"x-key": api_key})
            if poll.is_error:
                raise RuntimeError(f"BFL polling error ({poll.status_code}): {poll.text[:300]}")
            data = poll.json()
            status = data.get("status")
            if status == "Ready":
                sample_url = (data.get("result") or {}).get("sample")
                if not sample_url:
                    raise RuntimeError("BFL Ready response missing result.sample")
                # BFL docs: do not send x-key header when downloading from delivery URL.
                asset = await client.get(sample_url)
                if asset.is_error:
                    raise RuntimeError(f"Failed to download BFL output ({asset.status_code})")
                content_type = asset.headers.get("content-type", "image/jpeg").split(";")[0].strip()
                return asset.content, content_type
            if status in {"Error", "Failed", "Request Moderated", "Content Moderated"}:
                raise RuntimeError(f"BFL generation failed with status: {status}")

    raise RuntimeError("BFL generation timed out")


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
) -> Tuple[bytes, str]:
    """Dispatch image-to-image generation to the configured provider."""
    provider = get_provider_for_model(model)
    if provider == "gemini":
        return await asyncio.to_thread(
            _generate_gemini,
            model=model,
            api_key=api_key,
            prompt=prompt,
            image_bytes=image_bytes,
            mime_type=mime_type,
            aspect_ratio=aspect_ratio,
            resolution=resolution,
        )
    if provider == "openai":
        return await _generate_openai(
            model=model,
            api_key=api_key,
            prompt=prompt,
            image_bytes=image_bytes,
            mime_type=mime_type,
            aspect_ratio=aspect_ratio,
            quality=quality,
        )
    if provider == "bfl":
        return await _generate_bfl(
            model=model,
            api_key=api_key,
            prompt=prompt,
            image_bytes=image_bytes,
            aspect_ratio=aspect_ratio,
        )
    raise ValueError(f"Unsupported provider '{provider}'")
