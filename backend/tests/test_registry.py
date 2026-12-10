"""Tests for centralized MODEL_REGISTRY and model resolution."""

import pytest

from adapters import (
    DEFAULT_MODEL_ID,
    MODEL_REGISTRY,
    get_adapter_for_model,
    get_target_dimensions,
    list_public_models,
    resolve_model,
)


def test_registry_completeness_and_uniqueness():
    assert len(MODEL_REGISTRY) >= 4
    assert DEFAULT_MODEL_ID in MODEL_REGISTRY

    seen_ids = set()
    valid_providers = {"gemini", "openai", "bfl"}
    for key, model in MODEL_REGISTRY.items():
        assert model.id == key
        assert model.id not in seen_ids
        seen_ids.add(model.id)
        assert model.provider in valid_providers
        assert model.api_model_id
        assert model.name
        assert len(model.supported_resolutions) >= 1
        assert len(model.supported_aspect_ratios) >= 1


def test_resolve_model_and_aliases():
    nb3 = resolve_model("nano-banana-3")
    assert nb3.api_model_id == "gemini-nano-banana-3"
    assert nb3.supports_transparency is True
    assert nb3.max_reference_images == 14

    alias = resolve_model("gemini-nano-banana-3")
    assert alias.id == "nano-banana-3"

    legacy = resolve_model("gemini-3.1-flash-image-preview")
    assert legacy.status == "deprecated"
    assert legacy.provider == "gemini"


def test_unsupported_model_rejected():
    with pytest.raises(ValueError, match="Unsupported model"):
        resolve_model("nonexistent-model-999")


def test_adapter_selection():
    for model_id, definition in MODEL_REGISTRY.items():
        resolved, adapter = get_adapter_for_model(model_id)
        assert resolved.id == definition.id
        assert adapter.provider == definition.provider


def test_list_public_models_excludes_internal_dimensions():
    public_all = list_public_models(include_deprecated=True)
    assert len(public_all) == len(MODEL_REGISTRY)
    for item in public_all:
        assert "dimensions_by_resolution" not in item

    public_active = list_public_models(include_deprecated=False)
    assert all(item["status"] != "deprecated" for item in public_active)


def test_target_dimensions_lookup():
    assert get_target_dimensions("nano-banana-3", "1K", "1:1") == (1024, 1024)
    assert get_target_dimensions("gemini-nano-banana-3", "2K", "16:9") == (2752, 1536)
    assert get_target_dimensions("gpt-image-1", "1K", "1:1") is None
