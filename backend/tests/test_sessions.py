"""Tests for Phase 3 multi-turn editing sessions and Interactions API adapter."""

import io
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from PIL import Image

from main import app

client = TestClient(app)


def _png_bytes(color=(10, 120, 200)) -> bytes:
    img = Image.new("RGB", (64, 64), color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_create_session_succeeds_for_multi_turn_model():
    resp = client.post(
        "/api/v2/sessions",
        json={"model": "nano-banana-3", "title": "Bottle Shoot"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert data["session"]["id"].startswith("sess_")
    assert data["session"]["model_id"] == "nano-banana-3"
    assert data["session"]["provider"] == "gemini"
    assert data["session"]["supports_multi_turn"] is True
    assert data["session"]["max_reference_images"] == 14


def test_create_session_rejects_unsupported_providers():
    for model_id in ("gpt-image-1", "flux-2-pro"):
        resp = client.post("/api/v2/sessions", json={"model": model_id})
        assert resp.status_code == 400
        assert "does not support multi-turn" in resp.json()["detail"]


def test_get_session_reports_local_first_storage():
    resp = client.get("/api/v2/sessions/sess_abc123")
    assert resp.status_code == 200
    data = resp.json()
    assert data["storage"] == "local-first"


def test_execute_turn_initial_and_followup_interaction_id_propagation():
    out_bytes = _png_bytes((20, 200, 100))
    fake_interaction_1 = SimpleNamespace(
        id="int_turn_1",
        output_text="Created initial studio shot.",
        output_image=SimpleNamespace(data=out_bytes, mime_type="image/png"),
        steps=[],
    )
    fake_interaction_2 = SimpleNamespace(
        id="int_turn_2",
        output_text="Added warm shadows.",
        output_image=SimpleNamespace(data=out_bytes, mime_type="image/png"),
        steps=[],
    )

    with patch("adapters.gemini.genai.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client.interactions.create.side_effect = [
            fake_interaction_1,
            fake_interaction_2,
        ]
        mock_client_cls.return_value = mock_client

        # Turn 1: initial image + 2 reference images
        resp1 = client.post(
            "/api/v2/sessions/sess_1/turns",
            files=[
                ("image", ("product.png", io.BytesIO(_png_bytes()), "image/png")),
                ("references", ("angle2.png", io.BytesIO(_png_bytes((1, 2, 3))), "image/png")),
                ("references", ("label.png", io.BytesIO(_png_bytes((4, 5, 6))), "image/png")),
            ],
            data={
                "prompt": "Place product on a white studio pedestal",
                "model": "nano-banana-3",
                "aspect_ratio": "1:1",
                "resolution": "1K",
                "api_key": "test-byok-key",
            },
        )
        assert resp1.status_code == 200
        body1 = resp1.json()
        assert body1["interaction_id"] == "int_turn_1"
        assert body1["turn"]["reference_count"] == 3

        # Verify 1 text + 3 images sent to interactions.create
        first_call_kwargs = mock_client.interactions.create.call_args_list[0].kwargs
        assert first_call_kwargs["model"] == "gemini-nano-banana-3"
        assert first_call_kwargs["store"] is True
        assert "previous_interaction_id" not in first_call_kwargs
        assert len(first_call_kwargs["input"]) == 4

        # Turn 2: text-only follow-up with previous_interaction_id
        resp2 = client.post(
            "/api/v2/sessions/sess_1/turns",
            data={
                "prompt": "Make the shadows softer",
                "model": "nano-banana-3",
                "previous_interaction_id": "int_turn_1",
                "api_key": "test-byok-key",
            },
        )
        assert resp2.status_code == 200
        body2 = resp2.json()
        assert body2["interaction_id"] == "int_turn_2"
        second_call_kwargs = mock_client.interactions.create.call_args_list[1].kwargs
        assert second_call_kwargs["previous_interaction_id"] == "int_turn_1"


def test_execute_turn_handles_expired_interaction():
    with patch("adapters.gemini.genai.Client") as mock_client_cls:
        mock_client = MagicMock()
        mock_client.interactions.create.side_effect = RuntimeError(
            "404 Interaction int_old_123 not found or expired"
        )
        mock_client_cls.return_value = mock_client

        resp = client.post(
            "/api/v2/sessions/sess_1/turns",
            data={
                "prompt": "Change background to slate",
                "model": "nano-banana-3",
                "previous_interaction_id": "int_old_123",
                "api_key": "test-byok-key",
            },
        )
    assert resp.status_code == 410
    assert resp.json()["code"] == "INTERACTION_EXPIRED"


def test_execute_turn_enforces_reference_limit():
    files = [
        ("references", (f"ref_{i}.png", io.BytesIO(_png_bytes()), "image/png"))
        for i in range(15)
    ]
    resp = client.post(
        "/api/v2/sessions/sess_1/turns",
        files=files,
        data={
            "prompt": "Combine all",
            "model": "nano-banana-3",
            "api_key": "test-byok-key",
        },
    )
    assert resp.status_code == 400
    assert "at most 14 reference images" in resp.json()["detail"]


def test_execute_turn_requires_byok_key(monkeypatch):
    monkeypatch.setattr("main.ALLOW_SERVER_FALLBACK_KEYS", False)
    resp = client.post(
        "/api/v2/sessions/sess_1/turns",
        data={
            "prompt": "Edit",
            "model": "nano-banana-3",
            "previous_interaction_id": "int_1",
        },
    )
    assert resp.status_code == 401
    assert "API key is required" in resp.json()["detail"]
