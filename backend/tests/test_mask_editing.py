"""Tests for Phase 4.1 native Nano Banana 3 binary-mask, visual-annotation, and transparency support."""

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

from adapters.base import GenerationRequest, ProviderAdapterError
from adapters.gemini import GeminiAdapter
from adapters.registry import resolve_model
from image_pipeline import BINARY_MASK_MAX_PIXELS, validate_base_and_binary_mask
from main import app

client = TestClient(app)


def _rgb_bytes(size=(64, 64), color=(10, 120, 200), fmt="PNG") -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def _rgba_transparent_bytes(size=(64, 64)) -> bytes:
    img = Image.new("RGBA", size, (10, 120, 200, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _mask_bytes(size=(64, 64), white_box=(16, 16, 48, 48), fmt="PNG") -> bytes:
    img = Image.new("L", size, 0)
    if white_box is not None:
        for y in range(white_box[1], white_box[3]):
            for x in range(white_box[0], white_box[2]):
                img.putpixel((x, y), 255)
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# 1. validate_base_and_binary_mask unit tests
# ---------------------------------------------------------------------------


def test_validate_binary_mask_accepts_opaque_base_and_normalizes_strict_bw():
    base = _rgb_bytes((64, 64))
    mask = _mask_bytes((64, 64), white_box=(10, 10, 30, 30))

    norm_base, norm_mask, dims = validate_base_and_binary_mask(base, mask)
    assert dims == (64, 64)

    with Image.open(io.BytesIO(norm_base)) as b_img:
        assert b_img.format == "PNG"
        assert b_img.mode == "RGB"
        assert b_img.size == (64, 64)

    with Image.open(io.BytesIO(norm_mask)) as m_img:
        assert m_img.format == "PNG"
        assert m_img.mode == "L"
        assert m_img.size == (64, 64)
        extrema = set(m_img.getdata())
        assert extrema == {0, 255}


def test_validate_binary_mask_rejects_transparent_base_image():
    base = _rgba_transparent_bytes((64, 64))
    mask = _mask_bytes((64, 64))

    with pytest.raises(ValueError, match="transparent"):
        validate_base_and_binary_mask(base, mask)


def test_validate_binary_mask_normalizes_exif_orientation():
    # Create a 40x80 image with EXIF Orientation=6 (90 deg CW -> normalized 80x40)
    img = Image.new("RGB", (40, 80), (50, 100, 150))
    exif = img.getexif()
    exif[0x0112] = 6
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    base = buf.getvalue()

    mask = _mask_bytes((80, 40), white_box=(10, 10, 30, 30))
    norm_base, _, dims = validate_base_and_binary_mask(base, mask)
    assert dims == (80, 40)

    with Image.open(io.BytesIO(norm_base)) as b_img:
        assert b_img.size == (80, 40)


def test_validate_binary_mask_rejects_non_png_mask():
    base = _rgb_bytes((64, 64))
    jpeg_mask = _mask_bytes((64, 64), fmt="JPEG")

    with pytest.raises(ValueError, match="lossless PNG"):
        validate_base_and_binary_mask(base, jpeg_mask)


def test_validate_binary_mask_rejects_dimension_mismatch():
    base = _rgb_bytes((64, 64))
    mask = _mask_bytes((32, 32), white_box=(8, 8, 24, 24))

    with pytest.raises(ValueError, match="dimensions"):
        validate_base_and_binary_mask(base, mask)


def test_validate_binary_mask_rejects_empty_selection():
    base = _rgb_bytes((64, 64))
    mask = _mask_bytes((64, 64), white_box=None)

    with pytest.raises(ValueError, match="empty"):
        validate_base_and_binary_mask(base, mask)


def test_validate_binary_mask_rejects_exceeding_pixel_limit():
    base = _rgb_bytes((100, 100))
    mask = _mask_bytes((100, 100))

    with pytest.raises(ValueError, match="exceeds"):
        validate_base_and_binary_mask(base, mask, max_pixels=5_000)


# ---------------------------------------------------------------------------
# 2. GeminiAdapter Interactions API contract tests (mocked)
# ---------------------------------------------------------------------------


@pytest.mark.anyio
async def test_gemini_adapter_binary_mask_and_transparency_payload_contract():
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    output_b64 = base64.b64encode(_rgb_bytes((64, 64), (255, 0, 0))).decode("utf-8")
    mock_interaction = SimpleNamespace(
        id="inter_mask_1",
        output_image=SimpleNamespace(data=output_b64, mime_type="image/png"),
        steps=None,
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    req = GenerationRequest(
        model=model_def,
        api_key="test-key",
        prompt="Replace the painted bottle cap with brushed brass.",
        image_bytes=_rgb_bytes((64, 64)),
        mime_type="image/png",
        mask_bytes=_mask_bytes((64, 64)),
        mask_mode="binary",
        transparent_background=True,
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="2K",
        output_mime_type="image/png",
    )

    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        result = await adapter.generate(req)

    assert result.interaction_id == "inter_mask_1"
    call_kwargs = mock_client.interactions.create.call_args.kwargs

    # Verify Interactions API flat Content list + annotations structure (no GenerateContent imageMetadata)
    content_items = call_kwargs["input"]
    assert isinstance(content_items, list)
    assert content_items[0] == {
        "type": "text",
        "text": "Replace the painted bottle cap with brushed brass.",
    }
    assert content_items[1]["type"] == "image"
    assert content_items[1]["mime_type"] == "image/png"
    assert content_items[1]["annotations"] == {"reference_type": "base_image"}
    assert "imageMetadata" not in content_items[1]

    assert content_items[2]["type"] == "image"
    assert content_items[2]["mime_type"] == "image/png"
    assert content_items[2]["annotations"] == {"reference_type": "mask"}
    assert "imageMetadata" not in content_items[2]

    # Verify documented transparent output configuration
    assert call_kwargs["response_format"]["mime_type"] == "image/png"
    assert call_kwargs["response_format"]["background"] == "transparent"


@pytest.mark.anyio
async def test_google_genai_sdk_serializes_binary_mask_and_transparency_over_http():
    """Exercise the real google-genai SDK Pydantic unmarshaller + HTTP serializer via MockTransport."""
    captured: dict = {}
    output_b64 = base64.b64encode(_rgb_bytes((64, 64), (10, 200, 100))).decode("utf-8")

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["body"] = json.loads(request.content.decode("utf-8"))
        return httpx.Response(
            200,
            json={
                "id": "inter_http_1",
                "status": "completed",
                "outputs": [
                    {
                        "type": "image",
                        "data": output_b64,
                        "mime_type": "image/png",
                    }
                ],
            },
        )

    real_client = genai.Client(
        api_key="dummy-key",
        http_options={"httpx_client": httpx.Client(transport=httpx.MockTransport(handler))},
    )
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    req = GenerationRequest(
        model=model_def,
        api_key="dummy-key",
        prompt="Replace masked area with brushed gold.",
        image_bytes=_rgb_bytes((64, 64)),
        mime_type="image/png",
        mask_bytes=_mask_bytes((64, 64)),
        mask_mode="binary",
        transparent_background=True,
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="2K",
        output_mime_type="image/png",
    )

    with patch("adapters.gemini.genai.Client", return_value=real_client):
        result = await adapter.generate(req)

    assert result.interaction_id == "inter_http_1"
    assert len(result.assets) == 1
    assert captured["url"].endswith("/interactions")
    sent_content = captured["body"]["input"][0]["content"]
    assert sent_content[1]["annotations"] == {"reference_type": "base_image"}
    assert sent_content[2]["annotations"] == {"reference_type": "mask"}
    assert captured["body"]["response_format"]["background"] == "transparent"
    assert captured["body"]["response_format"]["mime_type"] == "image/png"


@pytest.mark.anyio
async def test_gemini_adapter_visual_annotation_payload_contract():
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    output_b64 = base64.b64encode(_rgb_bytes((64, 64), (0, 255, 0))).decode("utf-8")
    mock_interaction = SimpleNamespace(
        id="inter_soft_1",
        output_image=SimpleNamespace(data=output_b64, mime_type="image/png"),
        steps=None,
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    req = GenerationRequest(
        model=model_def,
        api_key="test-key",
        prompt="Change the red circled area to matte black.",
        mask_bytes=_rgb_bytes((64, 64), (200, 10, 10)),
        mask_mode="visual_annotation",
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="1K",
        output_mime_type="image/png",
    )

    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        result = await adapter.generate(req)

    assert result.interaction_id == "inter_soft_1"
    call_kwargs = mock_client.interactions.create.call_args.kwargs
    input_items = call_kwargs["input"]
    assert input_items[0] == {"type": "text", "text": "Change the red circled area to matte black."}
    assert input_items[1]["type"] == "image"
    assert "annotations" not in input_items[1]
    assert "background" not in call_kwargs["response_format"]


@pytest.mark.anyio
async def test_gemini_adapter_rejects_4k_resolution_in_binary_mask_mode():
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    req = GenerationRequest(
        model=model_def,
        api_key="test-key",
        prompt="Edit region",
        image_bytes=_rgb_bytes((64, 64)),
        mask_bytes=_mask_bytes((64, 64)),
        mask_mode="binary",
        multi_turn=True,
        resolution="4K",
    )

    with pytest.raises(ProviderAdapterError, match="2K resolution"):
        await adapter.generate(req)


# ---------------------------------------------------------------------------
# 3. FastAPI /api/v2/sessions/{session_id}/turns endpoint tests
# ---------------------------------------------------------------------------


def test_session_turn_endpoint_rejects_invalid_mask_mode():
    resp = client.post(
        "/api/v2/sessions/sess_123/turns",
        data={
            "prompt": "Edit",
            "model": "nano-banana-3",
            "mask_mode": "unknown_mode",
            "api_key": "test-key",
        },
    )
    assert resp.status_code == 400
    assert "mask_mode" in resp.json()["detail"]


def test_session_turn_endpoint_rejects_transparent_base_in_binary_mode():
    resp = client.post(
        "/api/v2/sessions/sess_123/turns",
        data={
            "prompt": "Edit",
            "model": "nano-banana-3",
            "mask_mode": "binary",
            "api_key": "test-key",
        },
        files={
            "image": ("base.png", _rgba_transparent_bytes((64, 64)), "image/png"),
            "mask": ("mask.png", _mask_bytes((64, 64)), "image/png"),
        },
    )
    assert resp.status_code == 400
    assert "transparent" in resp.json()["detail"].lower()


def test_session_turn_endpoint_binary_mask_and_transparent_output_metadata():
    output_b64 = base64.b64encode(_rgb_bytes((64, 64), (20, 200, 90))).decode("utf-8")
    mock_interaction = SimpleNamespace(
        id="inter_ep_1",
        output_image=SimpleNamespace(data=output_b64, mime_type="image/png"),
        steps=None,
    )
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = mock_interaction

    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        resp = client.post(
            "/api/v2/sessions/sess_123/turns",
            data={
                "prompt": "Replace masked area with marble",
                "model": "nano-banana-3",
                "mask_mode": "binary",
                "transparent_background": "true",
                "resolution": "2K",
                "api_key": "test-key",
            },
            files={
                "image": ("base.png", _rgb_bytes((64, 64)), "image/png"),
                "mask": ("mask.png", _mask_bytes((64, 64)), "image/png"),
            },
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["interaction_id"] == "inter_ep_1"
    assert body["turn"]["mask_mode"] == "binary"
    assert body["turn"]["transparent_background"] is True


# ---------------------------------------------------------------------------
# 4. Optional real Nano Banana 3 smoke tests (require GEMINI_API_KEY)
# ---------------------------------------------------------------------------


_SKIP_NO_KEY = pytest.mark.skipif(
    not os.getenv("GEMINI_API_KEY"),
    reason="GEMINI_API_KEY not set; skipping real Nano Banana 3 smoke test.",
)


@_SKIP_NO_KEY
@pytest.mark.anyio
async def test_real_nano_banana_3_normal_editing_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    req = GenerationRequest(
        model=model_def,
        api_key=api_key,
        prompt="Place this studio cube on a warm oak tabletop with soft natural light.",
        image_bytes=_rgb_bytes((128, 128), (220, 220, 220)),
        mime_type="image/png",
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="1K",
        output_mime_type="image/png",
    )
    result = await adapter.generate(req)
    assert len(result.assets) >= 1
    assert result.interaction_id is not None


@_SKIP_NO_KEY
@pytest.mark.anyio
async def test_real_nano_banana_3_visual_annotation_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    req = GenerationRequest(
        model=model_def,
        api_key=api_key,
        prompt="Replace the red-highlighted center square with matte black ceramic.",
        mask_bytes=_rgb_bytes((128, 128), (220, 40, 40)),
        mask_mode="visual_annotation",
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="1K",
        output_mime_type="image/png",
    )
    result = await adapter.generate(req)
    assert len(result.assets) >= 1
    assert result.interaction_id is not None


@_SKIP_NO_KEY
@pytest.mark.anyio
async def test_real_nano_banana_3_binary_mask_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    req = GenerationRequest(
        model=model_def,
        api_key=api_key,
        prompt="Turn the white masked square bright gold.",
        image_bytes=_rgb_bytes((128, 128), (220, 220, 220)),
        mime_type="image/png",
        mask_bytes=_mask_bytes((128, 128), white_box=(32, 32, 96, 96)),
        mask_mode="binary",
        transparent_background=False,
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="1K",
        output_mime_type="image/png",
    )
    result = await adapter.generate(req)
    assert len(result.assets) >= 1
    assert result.interaction_id is not None


@_SKIP_NO_KEY
@pytest.mark.anyio
async def test_real_nano_banana_3_transparent_png_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    req = GenerationRequest(
        model=model_def,
        api_key=api_key,
        prompt="A minimal brass compass icon centered on a transparent background.",
        transparent_background=True,
        multi_turn=True,
        aspect_ratio="1:1",
        resolution="1K",
        output_mime_type="image/png",
    )
    result = await adapter.generate(req)
    assert len(result.assets) >= 1
    assert result.assets[0].mime_type == "image/png"
    with Image.open(io.BytesIO(result.assets[0].data)) as out_img:
        assert out_img.mode == "RGBA"
        alpha_min, alpha_max = out_img.getchannel("A").getextrema()
        assert alpha_min < 255


@_SKIP_NO_KEY
@pytest.mark.anyio
async def test_real_nano_banana_3_multiturn_after_mask_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    model_def = resolve_model("nano-banana-3")
    adapter = GeminiAdapter()

    turn1 = await adapter.generate(
        GenerationRequest(
            model=model_def,
            api_key=api_key,
            prompt="Turn the white masked square bright gold.",
            image_bytes=_rgb_bytes((128, 128), (220, 220, 220)),
            mime_type="image/png",
            mask_bytes=_mask_bytes((128, 128), white_box=(32, 32, 96, 96)),
            mask_mode="binary",
            multi_turn=True,
            aspect_ratio="1:1",
            resolution="1K",
            output_mime_type="image/png",
        )
    )
    assert turn1.interaction_id is not None

    turn2 = await adapter.generate(
        GenerationRequest(
            model=model_def,
            api_key=api_key,
            prompt="Add a subtle warm drop shadow beneath the gold square.",
            previous_interaction_id=turn1.interaction_id,
            multi_turn=True,
            aspect_ratio="1:1",
            resolution="1K",
            output_mime_type="image/png",
        )
    )
    assert len(turn2.assets) >= 1
    assert turn2.interaction_id is not None
