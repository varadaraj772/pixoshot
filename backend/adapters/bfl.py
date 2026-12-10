"""Black Forest Labs (FLUX.2 Pro) provider adapter."""

from __future__ import annotations

import asyncio
import base64
import time

import httpx

from .base import (
    GeneratedAsset,
    GenerationRequest,
    GenerationResult,
    ModelAdapter,
    ProviderAdapterError,
)


class BFLAdapter(ModelAdapter):
    """Adapter for Black Forest Labs asynchronous polling image API."""

    provider = "bfl"

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        image_b64 = base64.b64encode(request.image_bytes).decode("utf-8")

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                submit = await client.post(
                    f"https://api.bfl.ai/v1/{request.model.api_model_id}",
                    headers={"x-key": request.api_key, "Content-Type": "application/json"},
                    json={
                        "prompt": request.prompt,
                        "input_image": image_b64,
                        "aspect_ratio": request.aspect_ratio,
                    },
                )
                if submit.is_error:
                    status = 401 if submit.status_code in {401, 403} else 429 if submit.status_code == 429 else 502
                    raise ProviderAdapterError(
                        f"BFL API error ({submit.status_code}): {submit.text[:300]}",
                        provider="bfl",
                        status_code=status,
                        retryable=submit.status_code in {429, 500, 502, 503, 504},
                    )

                submit_data = submit.json()
                polling_url = submit_data.get("polling_url")
                if not polling_url:
                    raise ProviderAdapterError(
                        "BFL API did not return polling_url",
                        provider="bfl",
                        status_code=502,
                    )

                deadline = time.monotonic() + 120
                while time.monotonic() < deadline:
                    await asyncio.sleep(0.75)
                    poll = await client.get(polling_url, headers={"x-key": request.api_key})
                    if poll.is_error:
                        raise ProviderAdapterError(
                            f"BFL polling error ({poll.status_code}): {poll.text[:300]}",
                            provider="bfl",
                            status_code=502,
                        )
                    data = poll.json()
                    status = data.get("status")
                    if status == "Ready":
                        sample_url = (data.get("result") or {}).get("sample")
                        if not sample_url:
                            raise ProviderAdapterError(
                                "BFL Ready response missing result.sample",
                                provider="bfl",
                                status_code=502,
                            )
                        # BFL docs: do not send x-key header when downloading from delivery URL.
                        asset = await client.get(sample_url)
                        if asset.is_error:
                            raise ProviderAdapterError(
                                f"Failed to download BFL output ({asset.status_code})",
                                provider="bfl",
                                status_code=502,
                            )
                        content_type = (
                            asset.headers.get("content-type", "image/jpeg").split(";")[0].strip()
                        )
                        return GenerationResult(
                            assets=[GeneratedAsset(data=asset.content, mime_type=content_type)],
                            provider=self.provider,
                            model_id=request.model.id,
                            api_model_id=request.model.api_model_id,
                        )
                    if status in {"Error", "Failed", "Request Moderated", "Content Moderated"}:
                        raise ProviderAdapterError(
                            f"BFL generation failed with status: {status}",
                            provider="bfl",
                            status_code=502,
                        )
        except ProviderAdapterError:
            raise
        except httpx.TimeoutException as exc:
            raise ProviderAdapterError(
                "BFL generation timed out",
                provider="bfl",
                status_code=504,
                retryable=True,
            ) from exc
        except httpx.HTTPError as exc:
            raise ProviderAdapterError(
                f"BFL transport error: {exc}",
                provider="bfl",
                status_code=502,
                retryable=True,
            ) from exc

        raise ProviderAdapterError("BFL generation timed out", provider="bfl", status_code=504)
