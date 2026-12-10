"""Strict XML-based SVG sanitizer and metadata extractor for untrusted model-generated SVGs."""

from __future__ import annotations

import base64
import io
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Set, Tuple

from PIL import Image

SVG_NS = "http://www.w3.org/2000/svg"
XLINK_NS = "http://www.w3.org/1999/xlink"

ALLOWED_ELEMENTS: Set[str] = {
    "svg",
    "g",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "defs",
    "linearGradient",
    "radialGradient",
    "stop",
    "clipPath",
    "mask",
    "pattern",
    "use",
    "image",
    "title",
    "desc",
    "style",
}

FORBIDDEN_ELEMENTS: Set[str] = {
    "script",
    "foreignObject",
    "iframe",
    "object",
    "embed",
    "audio",
    "video",
    "animate",
    "animateTransform",
    "animateMotion",
    "set",
    "handler",
}

ALLOWED_IMAGE_MIMES: Dict[str, str] = {
    "image/png": "PNG",
    "image/jpeg": "JPEG",
    "image/webp": "WEBP",
}

_DATA_URI_RE = re.compile(
    r"^data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$",
    re.IGNORECASE,
)
_UNSAFE_CSS_RE = re.compile(
    r"(@import|expression\s*\(|javascript:|vbscript:|-moz-binding|behavior\s*:)",
    re.IGNORECASE,
)
_CSS_URL_RE = re.compile(r"url\(\s*['\"]?([^)'\"]+)['\"]?\s*\)", re.IGNORECASE)


class SvgSanitizationError(ValueError):
    """Raised when an SVG fails parsing, security validation, or resource limits."""


@dataclass
class SvgLimits:
    max_svg_bytes: int = 5 * 1024 * 1024
    max_nodes: int = 5_000
    max_depth: int = 32
    max_layers: int = 200
    max_path_data_length: int = 250_000
    max_embedded_images: int = 32
    max_embedded_image_bytes: int = 2 * 1024 * 1024
    max_total_embedded_bytes: int = 8 * 1024 * 1024


@dataclass
class ExtractedSvgLayer:
    id: str
    name: str
    tag: str
    order: int
    editable_text: bool
    has_raster: bool


@dataclass
class SanitizedSvgResult:
    svg_text: str
    width: Optional[int]
    height: Optional[int]
    view_box: Optional[str]
    layers: List[ExtractedSvgLayer] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


def _strip_ns(tag: str) -> Tuple[Optional[str], str]:
    if tag.startswith("{") and "}" in tag:
        ns, local = tag[1:].split("}", 1)
        return ns, local
    return None, tag


def _parse_dimension(val: Optional[str]) -> Optional[int]:
    if not val:
        return None
    m = re.match(r"^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$", val)
    if not m:
        return None
    return max(1, int(round(float(m.group(1)))))


def _is_safe_url(value: str, *, allow_data_image: bool = False) -> bool:
    trimmed = value.strip()
    if not trimmed:
        return True
    if trimmed.startswith("#"):
        return True
    if allow_data_image and _DATA_URI_RE.match(trimmed):
        return True
    return False


def _normalize_css_for_inspection(css_text: str) -> str:
    # Strip CSS comments (e.g. u/*x*/rl(...))
    no_comments = re.sub(r"/\*.*?\*/", "", css_text, flags=re.DOTALL)

    # Decode CSS backslash escapes (e.g. \75rl(...) or \6a avascript:)
    def _decode_escape(match: re.Match[str]) -> str:
        hex_part = match.group(1)
        if hex_part:
            try:
                code = int(hex_part, 16)
                if 0 < code <= 0x10FFFF:
                    return chr(code)
            except ValueError:
                pass
        return match.group(2) or ""

    return re.sub(r"\\([0-9a-fA-F]{1,6})\s?|\\([^\r\n\f0-9a-fA-F])", _decode_escape, no_comments)


def _sanitize_css_text(css_text: str) -> str:
    normalized = _normalize_css_for_inspection(css_text)
    if _UNSAFE_CSS_RE.search(normalized):
        raise SvgSanitizationError("Unsafe CSS construct detected in SVG.")

    def _replace_url(match: re.Match[str]) -> str:
        target = match.group(1).strip()
        if target.startswith("#"):
            return match.group(0)
        raise SvgSanitizationError("External or unsafe URL reference in SVG CSS.")

    _CSS_URL_RE.sub(_replace_url, normalized)
    return normalized


def _validate_embedded_data_uri(
    uri: str,
    limits: SvgLimits,
    total_embedded_bytes: int,
) -> int:
    match = _DATA_URI_RE.match(uri.strip())
    if not match:
        raise SvgSanitizationError(
            "Embedded <image> must use a base64 data URI with image/png, image/jpeg, or image/webp."
        )
    declared_mime = match.group(1).lower()
    expected_pil_format = ALLOWED_IMAGE_MIMES.get(declared_mime)
    if not expected_pil_format:
        raise SvgSanitizationError(f"Unsupported embedded image MIME type '{declared_mime}'.")

    b64_payload = re.sub(r"\s+", "", match.group(2))
    try:
        decoded = base64.b64decode(b64_payload, validate=True)
    except Exception as exc:
        raise SvgSanitizationError(f"Invalid base64 payload in embedded <image>: {exc}") from exc

    if len(decoded) == 0 or len(decoded) > limits.max_embedded_image_bytes:
        raise SvgSanitizationError(
            f"Embedded image size ({len(decoded)} bytes) exceeds limit ({limits.max_embedded_image_bytes} bytes)."
        )
    if total_embedded_bytes + len(decoded) > limits.max_total_embedded_bytes:
        raise SvgSanitizationError(
            f"Total embedded raster payload exceeds limit ({limits.max_total_embedded_bytes} bytes)."
        )

    try:
        with Image.open(io.BytesIO(decoded)) as img:
            if img.format != expected_pil_format:
                raise SvgSanitizationError(
                    f"Embedded image content ({img.format}) does not match declared MIME type '{declared_mime}'."
                )
            w, h = img.size
            if w <= 0 or h <= 0 or w * h > 40_000_000:
                raise SvgSanitizationError(f"Invalid embedded image dimensions {w}x{h}.")
            img.verify()
    except SvgSanitizationError:
        raise
    except Exception as exc:
        raise SvgSanitizationError(f"Corrupt embedded raster image: {exc}") from exc

    return len(decoded)


def sanitize_svg(
    raw_svg: bytes | str,
    *,
    limits: Optional[SvgLimits] = None,
) -> SanitizedSvgResult:
    """Parse, validate, and sanitize an untrusted SVG document."""
    cfg = limits or SvgLimits()
    raw_bytes = raw_svg.encode("utf-8") if isinstance(raw_svg, str) else raw_svg
    if not raw_bytes or not raw_bytes.strip():
        raise SvgSanitizationError("SVG output is empty.")
    if len(raw_bytes) > cfg.max_svg_bytes:
        raise SvgSanitizationError(
            f"SVG byte size ({len(raw_bytes)}) exceeds limit ({cfg.max_svg_bytes} bytes)."
        )

    try:
        text_preview = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise SvgSanitizationError(f"SVG is not valid UTF-8: {exc}") from exc

    # Reject DTD, external entities, and XML entity expansion attacks before parsing
    if re.search(r"<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST|NOTATION)\b", text_preview, re.IGNORECASE):
        raise SvgSanitizationError("DTD and XML entity declarations are forbidden in SVG.")

    try:
        root = ET.fromstring(text_preview)
    except ET.ParseError as exc:
        raise SvgSanitizationError(f"Malformed SVG XML: {exc}") from exc

    root_ns, root_local = _strip_ns(root.tag)
    if root_local != "svg" or (root_ns is not None and root_ns != SVG_NS):
        raise SvgSanitizationError("Root element must be <svg> in the SVG namespace.")

    node_count = 0
    embedded_image_count = 0
    total_embedded_bytes = 0
    warnings: List[str] = []
    has_any_raster = False

    def _walk(elem: ET.Element, depth: int) -> None:
        nonlocal node_count, embedded_image_count, total_embedded_bytes, has_any_raster
        node_count += 1
        if node_count > cfg.max_nodes:
            raise SvgSanitizationError(f"SVG node count exceeds limit ({cfg.max_nodes}).")
        if depth > cfg.max_depth:
            raise SvgSanitizationError(f"SVG nesting depth exceeds limit ({cfg.max_depth}).")

        ns, local = _strip_ns(elem.tag)
        if ns is not None and ns != SVG_NS:
            raise SvgSanitizationError(f"Unsupported XML namespace '{ns}' on <{local}>.")
        if local in FORBIDDEN_ELEMENTS or local not in ALLOWED_ELEMENTS:
            raise SvgSanitizationError(f"Forbidden or unsupported SVG element <{local}>.")

        if local == "path":
            d_attr = elem.attrib.get("d", "")
            if len(d_attr) > cfg.max_path_data_length:
                raise SvgSanitizationError("SVG <path> data exceeds length limit.")

        if local == "style" and elem.text:
            elem.text = _sanitize_css_text(elem.text)

        # Inspect and sanitize attributes
        cleaned_attrib: Dict[str, str] = {}
        for attr_key, attr_val in elem.attrib.items():
            attr_ns, attr_local = _strip_ns(attr_key)
            if attr_ns is not None and attr_ns not in {SVG_NS, XLINK_NS}:
                continue
            lower_local = attr_local.lower()
            if lower_local.startswith("on"):
                # Strip all event handler attributes (onclick, onload, onerror, etc.)
                continue
            if lower_local == "style":
                cleaned_attrib[attr_key] = _sanitize_css_text(attr_val)
                continue
            if lower_local in {"href", "src"}:
                if local == "image":
                    embedded_image_count += 1
                    if embedded_image_count > cfg.max_embedded_images:
                        raise SvgSanitizationError(
                            f"Embedded image count exceeds limit ({cfg.max_embedded_images})."
                        )
                    total_embedded_bytes += _validate_embedded_data_uri(
                        attr_val, cfg, total_embedded_bytes
                    )
                    has_any_raster = True
                    cleaned_attrib[attr_key] = attr_val.strip()
                elif _is_safe_url(attr_val, allow_data_image=False):
                    cleaned_attrib[attr_key] = attr_val.strip()
                else:
                    raise SvgSanitizationError(
                        f"External or unsafe URL in '{attr_local}' on <{local}>."
                    )
                continue
            cleaned_attrib[attr_key] = attr_val

        elem.attrib.clear()
        elem.attrib.update(cleaned_attrib)

        # Recurse children
        for child in list(elem):
            _, child_local = _strip_ns(child.tag)
            if child_local in FORBIDDEN_ELEMENTS:
                raise SvgSanitizationError(f"Forbidden SVG element <{child_local}>.")
            _walk(child, depth + 1)

    _walk(root, 1)

    # Extract top-level layers
    layers: List[ExtractedSvgLayer] = []
    for idx, child in enumerate(list(root)):
        _, local = _strip_ns(child.tag)
        if local in {"defs", "title", "desc", "style"}:
            continue
        if len(layers) >= cfg.max_layers:
            raise SvgSanitizationError(f"SVG layer count exceeds limit ({cfg.max_layers}).")
        layer_id = child.attrib.get("id") or f"svg_layer_{len(layers)}"
        layer_name = (
            child.attrib.get("data-layer-name")
            or child.attrib.get("id")
            or ("Text Layer" if local == "text" else f"Layer {len(layers) + 1}")
        )
        has_text = local == "text" or any(
            _strip_ns(sub.tag)[1] == "text" for sub in child.iter()
        )
        has_raster = local == "image" or any(
            _strip_ns(sub.tag)[1] == "image" for sub in child.iter()
        )
        layers.append(
            ExtractedSvgLayer(
                id=layer_id,
                name=layer_name,
                tag=local,
                order=len(layers),
                editable_text=has_text,
                has_raster=has_raster,
            )
        )

    if has_any_raster:
        warnings.append(
            "SVG contains embedded raster image plates; those plates remain raster rather than editable vector geometry."
        )

    ET.register_namespace("", SVG_NS)
    ET.register_namespace("xlink", XLINK_NS)
    sanitized_xml = ET.tostring(root, encoding="unicode")

    view_box = root.attrib.get("viewBox")
    width = _parse_dimension(root.attrib.get("width"))
    height = _parse_dimension(root.attrib.get("height"))
    if (width is None or height is None) and view_box:
        parts = view_box.replace(",", " ").split()
        if len(parts) == 4:
            try:
                width = width or max(1, int(round(float(parts[2]))))
                height = height or max(1, int(round(float(parts[3]))))
            except ValueError:
                pass

    return SanitizedSvgResult(
        svg_text=sanitized_xml,
        width=width,
        height=height,
        view_box=view_box,
        layers=layers,
        warnings=warnings,
    )
