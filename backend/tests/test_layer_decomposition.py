"""Tests for Phase 4.2 native Nano Banana 3 layer decomposition."""

import base64
import io
import json
import os
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient
from google import genai
from PIL import Image

from adapters.base import DecompositionRequest, ProviderAdapterError
from adapters.gemini import GeminiAdapter
from adapters.registry import resolve_model
from main import app

client = TestClient(app)


def _rgb_png(size=(64, 64), color=(20, 40, 60)) -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _rgba_png(size=(64, 64), color=(200, 30, 30, 180)) -> bytes:
    img = Image.new("RGBA", size, color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.mark.anyio
async def test_google_genai_sdk_serializes_decomposition_and_extracts_dict_layers():
    """Exercise real google-genai SDK serialization + multi-layer dict output extraction."""
    captured: dict = {}
    layer0_b64 = base64.b64encode(_rgb_png((64, 64), (240, 240, 240))).decode("utf-8")
    layer1_b64 = base64.b64encode(_rgba_png((64, 64), (200, 30, 30, 180))).decode("utf-8")
    layer2_b64 = base64.b64encode(_rgba_png((64, 64), (30, 120, 220, 200))).decode("utf-8")

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["body"] = json.loads(request.content.decode("utf-8"))
        return httpx.Response(
            200,
            json={
                "id": "inter_decomp_http_1",
                "status": "completed",
                "outputs": [
                    {"type": "image", "data": layer0_b64, "mime_type": "image/png"},
                    {"type": "image", "data": layer1_b64, "mime_type": "image/png"},
                    {"type": "image", "data": layer2_b64, "mime_type": "image/png"},
                ],
            },
        )

    real_client = genai.Client(
        api_key="dummy-key",
        http_options={"httpx_client": httpx.Client(transport=httpx.MockTransport(handler))},
    )
    adapter = GeminiAdapter()
    req = DecompositionRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        image_bytes=_rgb_png((64, 64)),
        mime_type="image/png",
        instructions="Separate bottle, label, and studio backdrop.",
        target_layers=3,
        aspect_ratio="1:1",
        resolution="2K",
        thinking_level="high",
    )

    with patch("adapters.gemini.genai.Client", return_value=real_client):
        res = await adapter.decompose_layers(req)

    assert res.interaction_id == "inter_decomp_http_1"
    assert res.canvas_width == 64
    assert res.canvas_height == 64
    # Matching dimensions without provider offset metadata => inferred, not guaranteed
    assert res.alignment_guaranteed is False
    assert "inferred" in res.alignment_note.lower()
    assert len(res.layers) == 3

    assert res.layers[0].name == "Background"
    assert res.layers[0].order == 0
    assert res.layers[0].metadata.has_alpha is False
    assert res.layers[0].metadata.alignment_mode == "full_canvas_registered"

    assert res.layers[1].name == "Layer 1"
    assert res.layers[1].metadata.has_alpha is True
    assert res.layers[2].metadata.has_alpha is True

    # Verify serialized JSON body
    assert captured["body"]["generation_config"]["thinking_level"] == "high"
    assert "background" not in captured["body"]["response_format"]
    assert captured["body"]["response_format"]["mime_type"] == "image/png"
    assert "task" not in captured["body"]["response_format"]
    assert "task" not in captured["body"].get("generation_config", {})


@pytest.mark.anyio
async def test_gemini_adapter_extracts_attribute_style_layers_and_preserves_alpha():
    adapter = GeminiAdapter()
    layer0_b64 = base64.b64encode(_rgb_png((128, 128))).decode("utf-8")
    layer1_b64 = base64.b64encode(_rgba_png((128, 128), (10, 200, 10, 128))).decode("utf-8")

    mock_interaction = SimpleNamespace(
        id="inter_attr_1",
        output_text="Decomposed into 2 layers.",
        outputs=[
            SimpleNamespace(type="image", data=layer0_b64, mime_type="image/png", name="Backdrop"),
            SimpleNamespace(type="image", data=layer1_b64, mime_type="image/png", name="Bottle"),
        ],
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    req = DecompositionRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        image_bytes=_rgb_png((128, 128)),
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        res = await adapter.decompose_layers(req)

    assert len(res.layers) == 2
    assert res.layers[0].name == "Backdrop"
    assert res.layers[1].name == "Bottle"
    with Image.open(io.BytesIO(res.layers[1].data)) as l1_img:
        assert l1_img.mode == "RGBA"
        assert l1_img.getchannel("A").getextrema() == (128, 128)


@pytest.mark.anyio
async def test_gemini_adapter_marks_unaligned_dimensions_without_stretching():
    adapter = GeminiAdapter()
    layer0_b64 = base64.b64encode(_rgb_png((100, 100))).decode("utf-8")
    layer1_b64 = base64.b64encode(_rgba_png((40, 60))).decode("utf-8")

    mock_interaction = SimpleNamespace(
        id="inter_unaligned",
        outputs=[
            {"type": "image", "data": layer0_b64, "mime_type": "image/png"},
            {"type": "image", "data": layer1_b64, "mime_type": "image/png"},
        ],
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    req = DecompositionRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        image_bytes=_rgb_png((100, 100)),
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        res = await adapter.decompose_layers(req)

    assert res.alignment_guaranteed is False
    assert "not guaranteed" in res.alignment_note.lower()
    # Dimensions are preserved natively, never stretched
    assert (res.layers[1].metadata.width, res.layers[1].metadata.height) == (40, 60)
    assert res.layers[1].metadata.alignment_mode == "unaligned_dimensions"


@pytest.mark.anyio
async def test_gemini_adapter_rejects_malformed_or_missing_layer_output():
    adapter = GeminiAdapter()
    mock_interaction = SimpleNamespace(id="inter_empty", outputs=[])
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    req = DecompositionRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        image_bytes=_rgb_png((64, 64)),
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        with pytest.raises(ProviderAdapterError, match="did not return any image layers"):
            await adapter.decompose_layers(req)

    # Malformed bytes
    bad_b64 = base64.b64encode(b"not-an-image").decode("utf-8")
    mock_client.interactions.create.return_value = SimpleNamespace(
        id="inter_bad",
        outputs=[{"type": "image", "data": bad_b64, "mime_type": "image/png"}],
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        with pytest.raises(ProviderAdapterError, match="Malformed layer"):
            await adapter.decompose_layers(req)


@pytest.mark.anyio
async def test_gemini_adapter_excludes_thought_images_and_supports_explicit_offsets():
    adapter = GeminiAdapter()
    thought_b64 = base64.b64encode(_rgb_png((64, 64), (1, 1, 1))).decode("utf-8")
    layer0_b64 = base64.b64encode(_rgb_png((64, 64), (240, 240, 240))).decode("utf-8")
    layer1_b64 = base64.b64encode(_rgba_png((32, 32), (200, 30, 30, 200))).decode("utf-8")

    mock_interaction = SimpleNamespace(
        id="inter_thought_filter",
        outputs=[
            {"type": "image", "data": thought_b64, "mime_type": "image/png", "thought": True},
            {"type": "image", "data": layer0_b64, "mime_type": "image/png", "offset_x": 0, "offset_y": 0},
            {"type": "image", "data": layer1_b64, "mime_type": "image/png", "offset_x": 16, "offset_y": 16},
        ],
        steps=[SimpleNamespace(output_image=SimpleNamespace(data=thought_b64, mime_type="image/png"))],
        output_image=SimpleNamespace(data=thought_b64, mime_type="image/png"),
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    req = DecompositionRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        image_bytes=_rgb_png((64, 64)),
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        res = await adapter.decompose_layers(req)

    assert len(res.layers) == 2
    assert res.alignment_guaranteed is True
    assert res.layers[1].metadata.alignment_mode == "explicit_offset"
    assert (res.layers[1].metadata.offset_x, res.layers[1].metadata.offset_y) == (16, 16)


def test_decompose_endpoint_rejects_unsupported_model():
    resp = client.post(
        "/api/v2/sessions/sess_1/decompose",
        data={"model": "gpt-image-1", "api_key": "test-key"},
        files={"image": ("source.png", _rgb_png((64, 64)), "image/png")},
    )
    assert resp.status_code == 400
    assert "does not support native layer decomposition" in resp.json()["detail"]


def test_decompose_endpoint_success_with_mocked_client():
    layer0_b64 = base64.b64encode(_rgb_png((64, 64))).decode("utf-8")
    layer1_b64 = base64.b64encode(_rgba_png((64, 64))).decode("utf-8")
    mock_interaction = SimpleNamespace(
        id="inter_ep_decomp",
        outputs=[
            {"type": "image", "data": layer0_b64, "mime_type": "image/png"},
            {"type": "image", "data": layer1_b64, "mime_type": "image/png"},
        ],
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        resp = client.post(
            "/api/v2/sessions/sess_1/decompose",
            data={
                "model": "nano-banana-3",
                "instructions": "Split foreground and background",
                "resolution": "2K",
                "api_key": "test-key",
            },
            files={"image": ("source.png", _rgb_png((64, 64)), "image/png")},
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["decomposition_id"].startswith("decomp_")
    assert body["canvas_width"] == 64
    assert body["canvas_height"] == 64
    assert body["alignment_guaranteed"] is False
    assert len(body["layers"]) == 2
    assert body["layers"][1]["has_alpha"] is True
    assert body["layers"][1]["url"].startswith("data:image/png;base64,")


@pytest.mark.skipif(
    not os.getenv("GEMINI_API_KEY"),
    reason="GEMINI_API_KEY not set; skipping real Nano Banana 3 layer decomposition smoke test.",
)
@pytest.mark.anyio
async def test_real_nano_banana_3_layer_decomposition_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    adapter = GeminiAdapter()
    req = DecompositionRequest(
        model=resolve_model("nano-banana-3"),
        api_key=api_key,
        image_bytes=_rgb_png((128, 128), (180, 200, 220)),
        mime_type="image/png",
        instructions="Decompose into background plate and foreground object.",
        resolution="1K",
        thinking_level="high",
    )
    res = await adapter.decompose_layers(req)
    assert len(res.layers) >= 1
    assert res.interaction_id is not None
