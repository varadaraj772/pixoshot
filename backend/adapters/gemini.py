"""Google Gemini / Nano Banana provider adapter (single-turn and Interactions API multi-turn)."""

from __future__ import annotations

import asyncio
import base64
import io
from typing import Any, Dict, List, Optional, Tuple

from google import genai
from google.genai import types
from PIL import Image

from image_pipeline import (
    BINARY_MASK_MAX_PIXELS,
    has_transparency,
    image_to_png_bytes,
    load_image,
    validate_base_and_binary_mask,
)

from svg_sanitizer import SvgSanitizationError, sanitize_svg

from .base import (
    DecomposedLayer,
    DecompositionRequest,
    DecompositionResult,
    GeneratedAsset,
    GenerationRequest,
    GenerationResult,
    LayerMetadata,
    ModelAdapter,
    ProviderAdapterError,
    SvgLayerInfo,
    SvgLayeringRequest,
    SvgLayeringResult,
)


def _validate_reference_count(request: GenerationRequest) -> None:
    total_refs = (1 if request.image_bytes else 0) + len(request.reference_images)
    max_refs = request.model.max_reference_images
    if max_refs is not None and total_refs > max_refs:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' supports at most {max_refs} reference images, got {total_refs}.",
            provider="gemini",
            status_code=400,
        )


def _normalize_gemini_exception(exc: Exception) -> ProviderAdapterError:
    message = str(exc)
    lower = message.lower()
    if "interaction" in lower and any(
        token in lower for token in ("not found", "expired", "404", "does not exist", "invalid")
    ):
        return ProviderAdapterError(
            f"Gemini interaction expired or not found: {message[:280]}",
            provider="gemini",
            status_code=410,
            interaction_expired=True,
        )
    if "api key" in lower or "permission_denied" in lower or "403" in lower or "401" in lower:
        return ProviderAdapterError(
            f"Gemini authentication or billing error: {message[:280]}",
            provider="gemini",
            status_code=401,
        )
    if "429" in lower or "resource_exhausted" in lower:
        return ProviderAdapterError(
            f"Gemini rate limit or quota exceeded: {message[:280]}",
            provider="gemini",
            status_code=429,
            retryable=True,
        )
    return ProviderAdapterError(
        f"Gemini generation failed: {message[:280]}",
        provider="gemini",
        status_code=502,
    )


def _generate_gemini_sync(request: GenerationRequest) -> Tuple[bytes, str]:
    _validate_reference_count(request)
    try:
        client = genai.Client(api_key=request.api_key)
        contents: List[Any] = [request.prompt]
        if request.image_bytes:
            contents.append(
                types.Part.from_bytes(
                    data=request.image_bytes,
                    mime_type=request.mime_type or "image/jpeg",
                )
            )
        for ref in request.reference_images:
            contents.append(
                types.Part.from_bytes(
                    data=ref.data,
                    mime_type=ref.mime_type or "image/jpeg",
                )
            )

        config_kwargs: Dict[str, Any] = {
            "response_modalities": ["TEXT", "IMAGE"],
            "image_config": types.ImageConfig(
                aspect_ratio=request.aspect_ratio,
                image_size=request.resolution,
            ),
        }
        if request.output_mime_type and request.model.supports_transparency:
            config_kwargs["response_mime_type"] = request.output_mime_type

        config = types.GenerateContentConfig(**config_kwargs)
        result = client.models.generate_content(
            model=request.model.api_model_id,
            contents=contents,
            config=config,
        )
    except ProviderAdapterError:
        raise
    except Exception as exc:
        raise _normalize_gemini_exception(exc) from exc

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

    raise ProviderAdapterError("Gemini did not return an image", provider="gemini", status_code=502)


def _extract_interaction_image(interaction: Any) -> Tuple[bytes, str]:
    output_image = getattr(interaction, "output_image", None)
    if output_image and getattr(output_image, "data", None):
        raw = output_image.data
        out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
        mime = getattr(output_image, "mime_type", None) or "image/png"
        return out_bytes, mime

    for step in getattr(interaction, "steps", None) or []:
        step_image = getattr(step, "output_image", None) or getattr(step, "image", None)
        if step_image and getattr(step_image, "data", None):
            raw = step_image.data
            out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
            mime = getattr(step_image, "mime_type", None) or "image/png"
            return out_bytes, mime

    for out in getattr(interaction, "outputs", None) or []:
        if isinstance(out, dict):
            if out.get("type") == "image" and out.get("data"):
                raw = out["data"]
                out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
                mime = out.get("mime_type") or "image/png"
                return out_bytes, mime
        elif getattr(out, "type", None) == "image" and getattr(out, "data", None):
            raw = out.data
            out_bytes = raw if isinstance(raw, bytes) else base64.b64decode(str(raw))
            mime = getattr(out, "mime_type", None) or "image/png"
            return out_bytes, mime

    raise ProviderAdapterError(
        "Gemini Interactions API did not return an image",
        provider="gemini",
        status_code=502,
    )


def _generate_interaction_sync(
    request: GenerationRequest,
) -> Tuple[bytes, str, Optional[str], Optional[str]]:
    if not request.model.supports_multi_turn:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support multi-turn Interactions API.",
            provider="gemini",
            status_code=400,
        )
    if request.transparent_background and not request.model.supports_transparency:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support native transparent background generation.",
            provider="gemini",
            status_code=400,
        )
    _validate_reference_count(request)

    input_items: List[Dict[str, Any]]
    if request.mask_mode == "binary":
        if not request.model.supports_binary_mask:
            raise ProviderAdapterError(
                f"Model '{request.model.id}' does not support binary mask editing.",
                provider="gemini",
                status_code=400,
            )
        if not request.image_bytes or not request.mask_bytes:
            raise ProviderAdapterError(
                "Binary mask editing requires both a base image and a lossless PNG mask.",
                provider="gemini",
                status_code=400,
            )
        if request.model.max_mask_resolution == "2K" and request.resolution in {"4K", "8K"}:
            raise ProviderAdapterError(
                f"Binary mask editing on '{request.model.id}' supports up to 2K resolution (~4.2 MP); requested '{request.resolution}'.",
                provider="gemini",
                status_code=400,
            )
        max_pixels = request.model.max_mask_pixels or BINARY_MASK_MAX_PIXELS
        try:
            norm_base_bytes, norm_mask_bytes, _ = validate_base_and_binary_mask(
                request.image_bytes,
                request.mask_bytes,
                max_pixels=max_pixels,
            )
        except ValueError as exc:
            raise ProviderAdapterError(
                str(exc),
                provider="gemini",
                status_code=400,
            ) from exc

        content_items: List[Dict[str, Any]] = [
            {"type": "text", "text": request.prompt},
            {
                "type": "image",
                "data": base64.b64encode(norm_base_bytes).decode("utf-8"),
                "mime_type": "image/png",
                "annotations": {"reference_type": "base_image"},
            },
            {
                "type": "image",
                "data": base64.b64encode(norm_mask_bytes).decode("utf-8"),
                "mime_type": "image/png",
                "annotations": {"reference_type": "mask"},
            },
        ]
        for ref in request.reference_images:
            content_items.append(
                {
                    "type": "image",
                    "mime_type": ref.mime_type or "image/jpeg",
                    "data": base64.b64encode(ref.data).decode("utf-8"),
                }
            )
        # google-genai Interactions API expects a flat list of Content items;
        # the SDK normalizes it into [{"type": "user_input", "content": [...]}].
        input_items = content_items
    elif request.mask_mode == "visual_annotation":
        if not request.model.supports_soft_mask:
            raise ProviderAdapterError(
                f"Model '{request.model.id}' does not support visual-annotation editing.",
                provider="gemini",
                status_code=400,
            )
        if not request.mask_bytes:
            raise ProviderAdapterError(
                "Visual-annotation editing requires an annotated image.",
                provider="gemini",
                status_code=400,
            )
        input_items = [
            {"type": "text", "text": request.prompt},
            {
                "type": "image",
                "mime_type": "image/png",
                "data": base64.b64encode(request.mask_bytes).decode("utf-8"),
            },
        ]
        for ref in request.reference_images:
            input_items.append(
                {
                    "type": "image",
                    "mime_type": ref.mime_type or "image/jpeg",
                    "data": base64.b64encode(ref.data).decode("utf-8"),
                }
            )
    elif request.mask_mode is not None:
        raise ProviderAdapterError(
            f"Unsupported mask_mode '{request.mask_mode}'. Expected 'binary' or 'visual_annotation'.",
            provider="gemini",
            status_code=400,
        )
    else:
        input_items = [{"type": "text", "text": request.prompt}]
        if request.image_bytes:
            input_items.append(
                {
                    "type": "image",
                    "mime_type": request.mime_type or "image/jpeg",
                    "data": base64.b64encode(request.image_bytes).decode("utf-8"),
                }
            )
        for ref in request.reference_images:
            input_items.append(
                {
                    "type": "image",
                    "mime_type": ref.mime_type or "image/jpeg",
                    "data": base64.b64encode(ref.data).decode("utf-8"),
                }
            )

    response_format: Dict[str, Any] = {
        "type": "image",
        "mime_type": "image/png"
        if request.transparent_background
        else (request.output_mime_type or "image/png"),
        "aspect_ratio": request.aspect_ratio,
        "image_size": request.resolution,
    }
    if request.transparent_background:
        response_format["background"] = "transparent"

    kwargs: Dict[str, Any] = {
        "model": request.model.api_model_id,
        "input": input_items,
        "response_format": response_format,
        "store": True,
    }
    if request.previous_interaction_id:
        kwargs["previous_interaction_id"] = request.previous_interaction_id

    try:
        client = genai.Client(api_key=request.api_key)
        interaction = client.interactions.create(**kwargs)
    except ProviderAdapterError:
        raise
    except Exception as exc:
        raise _normalize_gemini_exception(exc) from exc

    out_bytes, mime_type = _extract_interaction_image(interaction)
    interaction_id = getattr(interaction, "id", None)
    output_text = getattr(interaction, "output_text", None)
    return out_bytes, mime_type, interaction_id, output_text


def _extract_interaction_images(
    interaction: Any,
) -> List[Tuple[bytes, str, Optional[str], Optional[int], Optional[int]]]:
    """Extract all image outputs from an Interactions API response.

    Returns tuples of (bytes, mime_type, optional_name, optional_offset_x, optional_offset_y).
    """
    results: List[Tuple[bytes, str, Optional[str], Optional[int], Optional[int]]] = []

    def _decode_raw(raw: Any) -> bytes:
        return raw if isinstance(raw, bytes) else base64.b64decode(str(raw))

    def _is_thought(item: Any) -> bool:
        if isinstance(item, dict):
            return bool(item.get("thought")) or item.get("type") == "thought"
        return bool(getattr(item, "thought", False)) or getattr(item, "type", None) == "thought"

    for out in getattr(interaction, "outputs", None) or []:
        if _is_thought(out):
            continue
        if isinstance(out, dict):
            if out.get("type") == "image" and out.get("data"):
                results.append(
                    (
                        _decode_raw(out["data"]),
                        out.get("mime_type") or "image/png",
                        out.get("name"),
                        out.get("offset_x"),
                        out.get("offset_y"),
                    )
                )
        elif getattr(out, "type", None) == "image" and getattr(out, "data", None):
            results.append(
                (
                    _decode_raw(out.data),
                    getattr(out, "mime_type", None) or "image/png",
                    getattr(out, "name", None),
                    getattr(out, "offset_x", None),
                    getattr(out, "offset_y", None),
                )
            )

    if results:
        return results

    for step in getattr(interaction, "steps", None) or []:
        if _is_thought(step):
            continue
        step_image = getattr(step, "output_image", None) or getattr(step, "image", None)
        if step_image and not _is_thought(step_image) and getattr(step_image, "data", None):
            results.append(
                (
                    _decode_raw(step_image.data),
                    getattr(step_image, "mime_type", None) or "image/png",
                    getattr(step_image, "name", None),
                    getattr(step_image, "offset_x", None),
                    getattr(step_image, "offset_y", None),
                )
            )

    if results:
        return results

    output_image = getattr(interaction, "output_image", None)
    if output_image and getattr(output_image, "data", None):
        results.append(
            (
                _decode_raw(output_image.data),
                getattr(output_image, "mime_type", None) or "image/png",
                getattr(output_image, "name", None),
                getattr(output_image, "offset_x", None),
                getattr(output_image, "offset_y", None),
            )
        )

    if not results:
        raise ProviderAdapterError(
            "Gemini Interactions API did not return any image layers",
            provider="gemini",
            status_code=502,
        )
    return results


def _build_decomposition_prompt(request: DecompositionRequest) -> str:
    layer_hint = (
        f"into {request.target_layers} separate full-canvas registered layers"
        if request.target_layers
        else "into separate full-canvas registered layers"
    )
    base_prompt = (
        f"Decompose this image {layer_hint} in back-to-front order at the exact original canvas "
        "dimensions, coordinates, and scale: Layer 0 must be one opaque, clean, naturally inpainted "
        "background plate with foreground objects removed; each subsequent layer must isolate one "
        "distinct foreground object, prop, graphic, or text element on a transparent RGBA background "
        "for independent editing. Preserve original spatial positioning and appearance without "
        "unnecessary visual modifications, artificial borders, added shadows, or extra objects."
    )
    if request.instructions and request.instructions.strip():
        return f"{base_prompt} Additional instructions: {request.instructions.strip()}"
    return base_prompt


def _decompose_layers_sync(request: DecompositionRequest) -> DecompositionResult:
    if not request.model.supports_layer_decomposition:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support native layer decomposition.",
            provider="gemini",
            status_code=400,
        )

    try:
        orig_img = load_image(request.image_bytes)
        orig_w, orig_h = orig_img.size
    except Exception as exc:
        raise ProviderAdapterError(
            f"Invalid source image for layer decomposition: {exc}",
            provider="gemini",
            status_code=400,
        ) from exc

    prompt = _build_decomposition_prompt(request)
    input_items: List[Dict[str, Any]] = [
        {"type": "text", "text": prompt},
        {
            "type": "image",
            "mime_type": request.mime_type or "image/png",
            "data": base64.b64encode(request.image_bytes).decode("utf-8"),
        },
    ]

    # Per Nano Banana 3 documentation, leave response_format.background unset/auto
    # for raster layer decomposition so Layer 0 keeps its inpainted background plate.
    response_format: Dict[str, Any] = {
        "type": "image",
        "mime_type": "image/png",
        "aspect_ratio": request.aspect_ratio,
        "image_size": request.resolution,
    }

    kwargs: Dict[str, Any] = {
        "model": request.model.api_model_id,
        "input": input_items,
        "response_format": response_format,
        "generation_config": {"thinking_level": request.thinking_level},
        "store": True,
    }
    if request.previous_interaction_id:
        kwargs["previous_interaction_id"] = request.previous_interaction_id

    try:
        client = genai.Client(api_key=request.api_key)
        interaction = client.interactions.create(**kwargs)
    except ProviderAdapterError:
        raise
    except Exception as exc:
        raise _normalize_gemini_exception(exc) from exc

    raw_layers = _extract_interaction_images(interaction)
    parsed_layers: List[DecomposedLayer] = []
    sizes: List[Tuple[int, int]] = []

    for idx, (raw_bytes, mime, opt_name, opt_x, opt_y) in enumerate(raw_layers):
        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                w, h = img.size
                if w <= 0 or h <= 0 or w * h > 40_000_000:
                    raise ValueError(f"Layer dimensions {w}x{h} exceed safety limit.")
                img.load()
                alpha = has_transparency(img)
                if img.format != "PNG":
                    png_bytes = image_to_png_bytes(img)
                else:
                    png_bytes = raw_bytes
        except Exception as exc:
            raise ProviderAdapterError(
                f"Malformed layer {idx} returned by provider: {exc}",
                provider="gemini",
                status_code=502,
            ) from exc

        sizes.append((w, h))
        parsed_layers.append(
            DecomposedLayer(
                layer_id=f"layer_{idx}",
                name=opt_name or ("Background" if idx == 0 else f"Layer {idx}"),
                order=idx,
                data=png_bytes,
                mime_type="image/png",
                metadata=LayerMetadata(
                    width=w,
                    height=h,
                    has_alpha=alpha,
                    offset_x=opt_x,
                    offset_y=opt_y,
                    alignment_mode="full_canvas_registered",
                ),
            )
        )

    canvas_w, canvas_h = sizes[0] if sizes else (orig_w, orig_h)
    all_match_canvas = all(w == canvas_w and h == canvas_h for w, h in sizes)
    has_all_offsets = all(
        layer.metadata.offset_x is not None and layer.metadata.offset_y is not None
        for layer in parsed_layers
    )

    if has_all_offsets:
        for layer in parsed_layers:
            layer.metadata.alignment_mode = "explicit_offset"
        alignment_guaranteed = True
        alignment_note = "Provider supplied explicit pixel offset metadata for all layers."
    elif all_match_canvas:
        for layer in parsed_layers:
            layer.metadata.offset_x = 0 if layer.metadata.offset_x is None else layer.metadata.offset_x
            layer.metadata.offset_y = 0 if layer.metadata.offset_y is None else layer.metadata.offset_y
            layer.metadata.alignment_mode = "full_canvas_registered"
        alignment_guaranteed = False
        alignment_note = (
            f"All {len(parsed_layers)} layers share matching canvas dimensions ({canvas_w}x{canvas_h}), "
            "but the provider did not supply explicit alignment metadata; pixel-perfect reconstruction "
            "is inferred rather than guaranteed."
        )
    else:
        for layer in parsed_layers:
            if layer.metadata.width != canvas_w or layer.metadata.height != canvas_h:
                layer.metadata.alignment_mode = "unaligned_dimensions"
        alignment_guaranteed = False
        alignment_note = (
            "Returned layers have differing dimensions without explicit offset metadata; "
            "composition is not guaranteed to reconstruct pixel-perfectly."
        )

    return DecompositionResult(
        layers=parsed_layers,
        provider="gemini",
        model_id=request.model.id,
        api_model_id=request.model.api_model_id,
        canvas_width=canvas_w,
        canvas_height=canvas_h,
        alignment_guaranteed=alignment_guaranteed,
        alignment_note=alignment_note,
        interaction_id=getattr(interaction, "id", None),
        output_text=getattr(interaction, "output_text", None),
    )


def _extract_svg_and_png_outputs(
    interaction: Any,
) -> Tuple[bytes, Optional[bytes]]:
    """Extract (svg_bytes, optional_png_preview_bytes) from Interactions API outputs by MIME type."""
    svg_bytes: Optional[bytes] = None
    png_bytes: Optional[bytes] = None

    def _is_thought(item: Any) -> bool:
        if isinstance(item, dict):
            return bool(item.get("thought")) or item.get("type") == "thought"
        return bool(getattr(item, "thought", False)) or getattr(item, "type", None) == "thought"

    def _decode_payload(raw: Any) -> bytes:
        if isinstance(raw, bytes):
            return raw
        text = str(raw)
        if text.lstrip().startswith("<"):
            return text.encode("utf-8")
        return base64.b64decode(text)

    def _inspect_item(item: Any) -> None:
        nonlocal svg_bytes, png_bytes
        if not item or _is_thought(item):
            return
        if isinstance(item, dict):
            mime = str(item.get("mime_type") or "").lower().split(";")[0].strip()
            raw_data = item.get("data") or item.get("text")
        else:
            mime = str(getattr(item, "mime_type", None) or "").lower().split(";")[0].strip()
            raw_data = getattr(item, "data", None) or getattr(item, "text", None)

        if not raw_data:
            return
        if mime == "image/svg+xml" and svg_bytes is None:
            svg_bytes = _decode_payload(raw_data)
        elif mime == "image/png" and png_bytes is None:
            png_bytes = _decode_payload(raw_data)

    for out in getattr(interaction, "outputs", None) or []:
        _inspect_item(out)

    if svg_bytes is None:
        for step in getattr(interaction, "steps", None) or []:
            if _is_thought(step):
                continue
            _inspect_item(getattr(step, "output_image", None) or getattr(step, "image", None))

    if svg_bytes is None:
        _inspect_item(getattr(interaction, "output_image", None))

    if svg_bytes is None:
        if png_bytes is not None:
            raise ProviderAdapterError(
                "Gemini returned a PNG preview without an editable SVG (image/svg+xml) output.",
                provider="gemini",
                status_code=502,
            )
        raise ProviderAdapterError(
            "Gemini Interactions API did not return an SVG (image/svg+xml) output.",
            provider="gemini",
            status_code=502,
        )
    return svg_bytes, png_bytes


def _generate_svg_layers_sync(request: SvgLayeringRequest) -> SvgLayeringResult:
    if not request.model.supports_svg_layering:
        raise ProviderAdapterError(
            f"Model '{request.model.id}' does not support native editable SVG layering.",
            provider="gemini",
            status_code=400,
        )
    if request.resolution not in {"1K", "2K"}:
        raise ProviderAdapterError(
            f"SVG layering supports '1K' and '2K' resolutions; requested '{request.resolution}'.",
            provider="gemini",
            status_code=400,
        )
    if not request.image_bytes and not (request.prompt and request.prompt.strip()):
        raise ProviderAdapterError(
            "SVG layering requires either a source image or a text prompt.",
            provider="gemini",
            status_code=400,
        )

    allowed_source_mimes = {"image/png", "image/jpeg", "image/webp"}
    input_items: List[Dict[str, Any]] = []
    prompt_parts: List[str] = []
    if request.prompt and request.prompt.strip():
        prompt_parts.append(request.prompt.strip())
    elif request.image_bytes:
        prompt_parts.append(
            "Convert this image into a clean, self-contained, editable layered SVG with named <g> layers and live <text> nodes."
        )
    if request.instructions and request.instructions.strip():
        prompt_parts.append(request.instructions.strip())

    input_items.append({"type": "text", "text": " ".join(prompt_parts)})

    if request.image_bytes:
        src_mime = (request.mime_type or "image/png").lower().split(";")[0].strip()
        if src_mime not in allowed_source_mimes:
            raise ProviderAdapterError(
                f"Unsupported source image MIME type '{src_mime}' for SVG layering. Expected PNG, JPEG, or WebP.",
                provider="gemini",
                status_code=400,
            )
        input_items.append(
            {
                "type": "image",
                "mime_type": src_mime,
                "data": base64.b64encode(request.image_bytes).decode("utf-8"),
            }
        )

    # Single-turn only (store=False, no previous_interaction_id, no conflicting response_format).
    kwargs: Dict[str, Any] = {
        "model": request.model.api_model_id,
        "input": input_items,
        "generation_config": {
            "image_config": {
                "task": "svg_layering",
                "image_size": request.resolution,
                "aspect_ratio": request.aspect_ratio,
            }
        },
        "store": False,
        "timeout": 300.0,
    }

    try:
        client = genai.Client(api_key=request.api_key)
        interaction = client.interactions.create(**kwargs)
    except ProviderAdapterError:
        raise
    except Exception as exc:
        raise _normalize_gemini_exception(exc) from exc

    raw_svg_bytes, png_preview_bytes = _extract_svg_and_png_outputs(interaction)

    try:
        sanitized = sanitize_svg(raw_svg_bytes)
    except SvgSanitizationError as exc:
        raise ProviderAdapterError(
            f"Generated SVG failed security sanitization: {exc}",
            provider="gemini",
            status_code=502,
        ) from exc

    return SvgLayeringResult(
        svg_text=sanitized.svg_text,
        png_preview_bytes=png_preview_bytes,
        provider="gemini",
        model_id=request.model.id,
        api_model_id=request.model.api_model_id,
        width=sanitized.width,
        height=sanitized.height,
        view_box=sanitized.view_box,
        layers=[
            SvgLayerInfo(
                id=layer.id,
                name=layer.name,
                tag=layer.tag,
                order=layer.order,
                editable_text=layer.editable_text,
                has_raster=layer.has_raster,
            )
            for layer in sanitized.layers
        ],
        warnings=sanitized.warnings,
        output_text=getattr(interaction, "output_text", None),
    )


class GeminiAdapter(ModelAdapter):
    """Adapter for Google Gemini / Nano Banana image models."""

    provider = "gemini"

    async def generate(self, request: GenerationRequest) -> GenerationResult:
        if request.multi_turn or request.previous_interaction_id:
            out_bytes, mime_type, interaction_id, output_text = await asyncio.to_thread(
                _generate_interaction_sync, request
            )
            return GenerationResult(
                assets=[GeneratedAsset(data=out_bytes, mime_type=mime_type)],
                provider=self.provider,
                model_id=request.model.id,
                api_model_id=request.model.api_model_id,
                interaction_id=interaction_id,
                output_text=output_text,
            )

        out_bytes, mime_type = await asyncio.to_thread(_generate_gemini_sync, request)
        return GenerationResult(
            assets=[GeneratedAsset(data=out_bytes, mime_type=mime_type)],
            provider=self.provider,
            model_id=request.model.id,
            api_model_id=request.model.api_model_id,
        )

    async def decompose_layers(self, request: DecompositionRequest) -> DecompositionResult:
        return await asyncio.to_thread(_decompose_layers_sync, request)

    async def generate_svg_layers(self, request: SvgLayeringRequest) -> SvgLayeringResult:
        return await asyncio.to_thread(_generate_svg_layers_sync, request)
