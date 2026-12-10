"""API endpoint tests for /api/v2/models and /generate BYOK validation."""

import io
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from PIL import Image

from adapters.base import GeneratedAsset, GenerationResult
from main import app

client = TestClient(app)


def test_get_v2_models_endpoint():
    resp = client.get("/api/v2/models")
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["default_model"] == "nano-banana-3"
    ids = {m["id"] for m in data["models"]}
    assert {"nano-banana-3", "gemini-3-pro-image-preview", "flux-2-pro", "gpt-image-1"} <= ids


def test_generate_rejects_unsupported_model():
    img = Image.new("RGB", (64, 64), (255, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    resp = client.post(
        "/generate",
        files={"images": ("test.png", buf, "image/png")},
        data={"template_id": "ecommerce", "model": "bad-model-id", "api_key": "k"},
    )
    assert resp.status_code == 400
    assert "Unsupported model" in resp.json()["detail"]


def test_generate_rejects_missing_api_key_when_no_fallback(monkeypatch):
    monkeypatch.setattr("main.ALLOW_SERVER_FALLBACK_KEYS", False)
    img = Image.new("RGB", (64, 64), (255, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    resp = client.post(
        "/generate",
        files={"images": ("test.png", buf, "image/png")},
        data={"template_id": "ecommerce", "model": "nano-banana-3"},
    )
    assert resp.status_code == 401
    assert "API key is required" in resp.json()["detail"]


def test_generate_success_via_mocked_adapter():
    in_img = Image.new("RGB", (64, 64), (255, 0, 0))
    in_buf = io.BytesIO()
    in_img.save(in_buf, format="PNG")
    in_buf.seek(0)

    out_img = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    out_buf = io.BytesIO()
    out_img.save(out_buf, format="PNG")

    fake_adapter = MagicMock()
    fake_adapter.generate = AsyncMock(
        return_value=GenerationResult(
            assets=[GeneratedAsset(data=out_buf.getvalue(), mime_type="image/png")],
            provider="gemini",
            model_id="nano-banana-3",
            api_model_id="gemini-nano-banana-3",
        )
    )

    with patch("main.get_adapter_for_model") as mock_get:
        from adapters import resolve_model

        mock_get.return_value = (resolve_model("nano-banana-3"), fake_adapter)
        resp = client.post(
            "/generate",
            files={"images": ("product.png", in_buf, "image/png")},
            data={
                "template_id": "ecommerce",
                "model": "nano-banana-3",
                "aspect_ratio": "1:1",
                "resolution": "1K",
                "api_key": "user-byok-key",
            },
        )

    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert len(body["images"]) == 1
    assert body["images"][0]["model"] == "nano-banana-3"
    assert body["images"][0]["url"].startswith("data:image/png;base64,")
