"""Tests for Phase 4.3 native editable SVG layering and strict XML SVG sanitization."""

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

from adapters.base import ProviderAdapterError, SvgLayeringRequest
from adapters.gemini import GeminiAdapter
from adapters.registry import resolve_model
from main import app
from svg_sanitizer import SvgLimits, SvgSanitizationError, sanitize_svg

client = TestClient(app)


def _png_bytes(size=(32, 32), color=(10, 120, 200)) -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _jpeg_bytes(size=(32, 32), color=(200, 100, 20)) -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _sample_svg(include_raster: bool = False) -> str:
    raster_node = ""
    if include_raster:
        png_b64 = base64.b64encode(_png_bytes((16, 16))).decode("utf-8")
        raster_node = f'<g id="bg-plate"><image href="data:image/png;base64,{png_b64}" width="512" height="512" /></g>'
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
        f"{raster_node}"
        '<g id="badge-shape"><rect x="40" y="40" width="432" height="432" fill="#18181b" /></g>'
        '<text id="headline" x="256" y="256" font-size="36" fill="#ffffff" text-anchor="middle">PIXOSHOT</text>'
        "</svg>"
    )


# ---------------------------------------------------------------------------
# 1. SVG Sanitizer Security & Resource Limit Tests
# ---------------------------------------------------------------------------


def test_sanitize_svg_preserves_layers_text_and_valid_embedded_raster():
    res = sanitize_svg(_sample_svg(include_raster=True))
    assert res.width == 512
    assert res.height == 512
    assert res.view_box == "0 0 512 512"
    assert len(res.layers) == 3
    assert res.layers[0].has_raster is True
    assert res.layers[2].editable_text is True
    assert any("embedded raster" in w.lower() for w in res.warnings)


def test_sanitize_svg_accepts_valid_jpeg_embedded_image():
    jpg_b64 = base64.b64encode(_jpeg_bytes((16, 16))).decode("utf-8")
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        f'<image href="data:image/jpeg;base64,{jpg_b64}" width="64" height="64" />'
        "</svg>"
    )
    res = sanitize_svg(svg)
    assert len(res.layers) == 1
    assert res.layers[0].has_raster is True


@pytest.mark.parametrize(
    "bad_svg",
    [
        "<svg><not-closed></svg>",
        '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg>&xxe;</svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>hi</div></foreignObject></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><use href="https://evil.example/a.svg#x" /></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><use href="javascript:alert(1)" /></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><style>@import url("https://evil.example/a.css");</style></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill: expression(alert(1))" /></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill: u/*x*/rl(https://evil.example/x.png)" /></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><style>.a { background: \\75rl(https://evil.example/x.png); }</style></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" /></svg>',
    ],
)
def test_sanitize_svg_rejects_malicious_inputs(bad_svg: str):
    with pytest.raises(SvgSanitizationError):
        sanitize_svg(bad_svg)


def test_sanitize_svg_strips_event_handlers():
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" viewBox="0 0 100 100">'
        '<rect x="0" y="0" width="100" height="100" onclick="steal()" onerror="x()" />'
        "</svg>"
    )
    res = sanitize_svg(svg)
    assert "onload" not in res.svg_text
    assert "onclick" not in res.svg_text
    assert "onerror" not in res.svg_text


def test_sanitize_svg_rejects_disguised_embedded_image_mime():
    fake_png_b64 = base64.b64encode(_jpeg_bytes((16, 16))).decode("utf-8")
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        f'<image href="data:image/png;base64,{fake_png_b64}" width="64" height="64" />'
        "</svg>"
    )
    with pytest.raises(SvgSanitizationError, match="does not match declared MIME"):
        sanitize_svg(svg)


def test_sanitize_svg_enforces_resource_limits():
    with pytest.raises(SvgSanitizationError, match="byte size"):
        sanitize_svg(_sample_svg(), limits=SvgLimits(max_svg_bytes=30))

    with pytest.raises(SvgSanitizationError, match="node count"):
        sanitize_svg(_sample_svg(), limits=SvgLimits(max_nodes=2))

    with pytest.raises(SvgSanitizationError, match="layer count"):
        sanitize_svg(_sample_svg(), limits=SvgLimits(max_layers=1))


def test_load_image_rejects_decompression_bomb_before_load():
    from image_pipeline import load_image

    fake_img = SimpleNamespace(size=(20_000, 20_000), load=MagicMock())
    with patch("image_pipeline.Image.open", return_value=fake_img):
        with pytest.raises(ValueError, match="pixel limit"):
            load_image(b"fake-bytes")
    fake_img.load.assert_not_called()


# ---------------------------------------------------------------------------
# 2. GeminiAdapter & Real SDK Serialization Contract Tests
# ---------------------------------------------------------------------------


@pytest.mark.anyio
async def test_google_genai_sdk_serializes_svg_layering_and_extracts_by_mime_order_agnostic():
    captured: dict = {}
    svg_b64 = base64.b64encode(_sample_svg().encode("utf-8")).decode("utf-8")
    png_b64 = base64.b64encode(_png_bytes((64, 64))).decode("utf-8")

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["body"] = json.loads(request.content.decode("utf-8"))
        # Return PNG before SVG + a thought image to verify MIME-based extraction & thought filtering
        return httpx.Response(
            200,
            json={
                "id": "inter_svg_1",
                "status": "completed",
                "outputs": [
                    {"type": "image", "data": png_b64, "mime_type": "image/png", "thought": True},
                    {"type": "image", "data": png_b64, "mime_type": "image/png"},
                    {"type": "image", "data": svg_b64, "mime_type": "image/svg+xml"},
                ],
            },
        )

    real_client = genai.Client(
        api_key="dummy-byok-key",
        http_options={"httpx_client": httpx.Client(transport=httpx.MockTransport(handler))},
    )
    adapter = GeminiAdapter()
    req = SvgLayeringRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-byok-key",
        prompt="Minimalist geometric coffee badge",
        resolution="2K",
        aspect_ratio="1:1",
    )

    with patch("adapters.gemini.genai.Client", return_value=real_client):
        res = await adapter.generate_svg_layers(req)

    assert "<svg" in res.svg_text
    assert res.png_preview_bytes == _png_bytes((64, 64))
    assert res.width == 512
    assert len(res.layers) == 2

    # Verify single-turn svg_layering task payload
    body = captured["body"]
    assert body["store"] is False
    assert "previous_interaction_id" not in body
    assert "response_format" not in body
    assert body["generation_config"]["image_config"]["task"] == "svg_layering"
    assert body["generation_config"]["image_config"]["image_size"] == "2K"


@pytest.mark.anyio
async def test_gemini_adapter_rejects_png_only_response_when_svg_missing():
    png_b64 = base64.b64encode(_png_bytes((32, 32))).decode("utf-8")
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = SimpleNamespace(
        id="inter_png_only",
        outputs=[SimpleNamespace(type="image", data=png_b64, mime_type="image/png")],
    )

    adapter = GeminiAdapter()
    req = SvgLayeringRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        prompt="Badge",
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        with pytest.raises(ProviderAdapterError, match="without an editable SVG"):
            await adapter.generate_svg_layers(req)


@pytest.mark.anyio
async def test_gemini_adapter_allows_missing_png_preview_when_svg_present():
    svg_b64 = base64.b64encode(_sample_svg().encode("utf-8")).decode("utf-8")
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = SimpleNamespace(
        id="inter_svg_only",
        outputs=[SimpleNamespace(type="image", data=svg_b64, mime_type="image/svg+xml")],
    )

    adapter = GeminiAdapter()
    req = SvgLayeringRequest(
        model=resolve_model("nano-banana-3"),
        api_key="dummy-key",
        prompt="Badge",
        resolution="1K",
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        res = await adapter.generate_svg_layers(req)
    assert res.png_preview_bytes is None
    assert "<svg" in res.svg_text


# ---------------------------------------------------------------------------
# 3. Endpoint /api/v2/svg-layering Tests
# ---------------------------------------------------------------------------


def test_svg_layering_endpoint_validation_and_success():
    # Unsupported model
    resp = client.post(
        "/api/v2/svg-layering",
        data={"model": "gpt-image-1", "prompt": "Badge", "api_key": "test-key"},
    )
    assert resp.status_code == 400

    # Unsupported image MIME
    resp_mime = client.post(
        "/api/v2/svg-layering",
        data={"model": "nano-banana-3", "api_key": "test-key"},
        files={"image": ("bad.gif", b"GIF89a", "image/gif")},
    )
    assert resp_mime.status_code == 400

    # Missing API key
    resp_auth = client.post(
        "/api/v2/svg-layering",
        data={"model": "nano-banana-3", "prompt": "Badge"},
    )
    assert resp_auth.status_code == 401

    # Success
    svg_b64 = base64.b64encode(_sample_svg(include_raster=True).encode("utf-8")).decode("utf-8")
    png_b64 = base64.b64encode(_png_bytes((32, 32))).decode("utf-8")
    mock_client = MagicMock()
    mock_client.interactions.create.return_value = SimpleNamespace(
        id="inter_ep_svg",
        outputs=[
            {"type": "image", "data": svg_b64, "mime_type": "image/svg+xml"},
            {"type": "image", "data": png_b64, "mime_type": "image/png"},
        ],
    )
    with patch("adapters.gemini.genai.Client", return_value=mock_client):
        ok_resp = client.post(
            "/api/v2/svg-layering",
            data={"model": "nano-banana-3", "prompt": "Badge", "resolution": "2K", "api_key": "test-key"},
        )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert body["success"] is True
    assert body["svg_id"].startswith("svg_")
    assert body["png_preview_url"].startswith("data:image/png;base64,")
    assert len(body["layers"]) == 3


@pytest.mark.skipif(
    not os.getenv("GEMINI_API_KEY"),
    reason="GEMINI_API_KEY not set; skipping real Nano Banana 3 SVG layering smoke test.",
)
@pytest.mark.anyio
async def test_real_nano_banana_3_svg_layering_smoke():
    api_key = os.environ["GEMINI_API_KEY"]
    adapter = GeminiAdapter()
    req = SvgLayeringRequest(
        model=resolve_model("nano-banana-3"),
        api_key=api_key,
        prompt="A clean minimalist geometric coffee shop badge with bold editable text 'ROAST'.",
        resolution="1K",
        aspect_ratio="1:1",
    )
    res = await adapter.generate_svg_layers(req)
    assert "<svg" in res.svg_text
    assert len(res.layers) >= 1
