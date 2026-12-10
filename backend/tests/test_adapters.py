"""Tests for provider adapters (mocked external APIs)."""

import base64
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from adapters import (
    GenerationRequest,
    ProviderAdapterError,
    get_adapter_for_model,
    resolve_model,
)
from adapters.bfl import BFLAdapter
from adapters.gemini import GeminiAdapter
from adapters.openai import OpenAIAdapter


@pytest.mark.parametrize(
    "model_id,expected_cls",
    [
        ("nano-banana-3", GeminiAdapter),
        ("gemini-3-pro-image-preview", GeminiAdapter),
        ("gpt-image-1", OpenAIAdapter),
        ("flux-2-pro", BFLAdapter),
    ],
)
def test_correct_adapter_class_selected(model_id, expected_cls):
    _, adapter = get_adapter_for_model(model_id)
    assert isinstance(adapter, expected_cls)


@pytest.mark.anyio
async def test_gemini_adapter_request_and_response_normalization():
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()
    fake_png = b"\x89PNG\r\n\x1a\nfake"

    fake_part = SimpleNamespace(
        inline_data=SimpleNamespace(data=fake_png, mime_type="image/png")
    )
    fake_result = SimpleNamespace(
        candidates=[SimpleNamespace(content=SimpleNamespace(parts=[fake_part]))],
        parts=[],
    )

    with patch("adapters.gemini.genai.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = fake_result
        mock_client_cls.return_value = mock_client

        result = await adapter.generate(
            GenerationRequest(
                model=model_def,
                api_key="test-gemini-key",
                prompt="studio product shot",
                image_bytes=b"input-bytes",
                mime_type="image/jpeg",
                aspect_ratio="1:1",
                resolution="2K",
                output_mime_type="image/png",
            )
        )

    assert result.provider == "gemini"
    assert result.model_id == "nano-banana-3"
    assert result.api_model_id == "gemini-nano-banana-3"
    assert len(result.assets) == 1
    assert result.assets[0].data == fake_png
    assert result.assets[0].mime_type == "image/png"
    mock_client_cls.assert_called_once_with(api_key="test-gemini-key")


@pytest.mark.anyio
async def test_gemini_adapter_normalizes_auth_error():
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    with patch("adapters.gemini.genai.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = RuntimeError("403 PERMISSION_DENIED: API key invalid")
        mock_client_cls.return_value = mock_client

        with pytest.raises(ProviderAdapterError) as exc_info:
            await adapter.generate(
                GenerationRequest(
                    model=model_def,
                    api_key="bad-key",
                    prompt="test",
                    image_bytes=b"img",
                )
            )
    assert exc_info.value.status_code == 401
    assert exc_info.value.provider == "gemini"


@pytest.mark.anyio
async def test_openai_adapter_request_and_response():
    model_def = resolve_model("gpt-image-1")
    adapter = OpenAIAdapter()
    fake_img = b"fake-openai-png"
    b64_payload = base64.b64encode(fake_img).decode("utf-8")

    mock_response = MagicMock()
    mock_response.is_error = False
    mock_response.json.return_value = {"data": [{"b64_json": b64_payload}]}

    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.post.return_value = mock_response

    with patch("adapters.openai.httpx.AsyncClient", return_value=mock_client):
        result = await adapter.generate(
            GenerationRequest(
                model=model_def,
                api_key="test-openai-key",
                prompt="clean white studio",
                image_bytes=b"input",
                aspect_ratio="3:2",
                quality="high",
            )
        )

    assert result.provider == "openai"
    assert result.assets[0].data == fake_img
    assert result.assets[0].mime_type == "image/png"
    call_kwargs = mock_client.post.call_args.kwargs
    assert call_kwargs["data"]["size"] == "1536x1024"
    assert call_kwargs["data"]["model"] == "gpt-image-1"


@pytest.mark.anyio
async def test_bfl_adapter_polling_and_download():
    model_def = resolve_model("flux-2-pro")
    adapter = BFLAdapter()
    fake_jpeg = b"fake-bfl-jpeg"

    submit_resp = MagicMock(is_error=False)
    submit_resp.json.return_value = {"polling_url": "https://api.bfl.ai/v1/get_result?id=123"}

    poll_resp = MagicMock(is_error=False)
    poll_resp.json.return_value = {
        "status": "Ready",
        "result": {"sample": "https://cdn.bfl.ai/output.jpg"},
    }

    dl_resp = MagicMock(is_error=False, content=fake_jpeg, headers={"content-type": "image/jpeg"})

    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.post.return_value = submit_resp
    mock_client.get.side_effect = [poll_resp, dl_resp]

    with patch("adapters.bfl.httpx.AsyncClient", return_value=mock_client), patch(
        "adapters.bfl.asyncio.sleep", new=AsyncMock()
    ):
        result = await adapter.generate(
            GenerationRequest(
                model=model_def,
                api_key="test-bfl-key",
                prompt="studio shot",
                image_bytes=b"input",
                aspect_ratio="1:1",
            )
        )

    assert result.provider == "bfl"
    assert result.assets[0].data == fake_jpeg
    assert result.assets[0].mime_type == "image/jpeg"
