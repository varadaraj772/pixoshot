"""Marketplace-ready image post-processing.

No background-removal model is used here. Gemini produces the product image;
this module only performs deterministic cleanup and layout with Pillow:
- flood-fill near-white borders to pure white
- crop to the visible product
- resize/center on a 2000x2000 white canvas
- compose infographic layouts
"""

from __future__ import annotations

import base64
import io
import os
import re
from typing import Any, Dict, List, Optional, Sequence, Tuple

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps


AMAZON_CANVAS_SIZE = 2000
AMAZON_TARGET_FILL = 0.85
SHOPIFY_CANVAS_SIZE = 2048
SHOPIFY_JPEG_MAX_BYTES = 1_500_000
JPEG_MAX_BYTES = 9_500_000
WHITE = (255, 255, 255)
MAX_DECODED_IMAGE_PIXELS = 40_000_000


def load_image(data: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(data))
    w, h = image.size
    if w <= 0 or h <= 0 or w * h > MAX_DECODED_IMAGE_PIXELS:
        raise ValueError(
            f"Image dimensions {w}x{h} exceed maximum allowed pixel limit ({MAX_DECODED_IMAGE_PIXELS})."
        )
    image.load()
    return ImageOps.exif_transpose(image).convert("RGBA")


def has_transparency(image: Image.Image) -> bool:
    """Return True if the image has an alpha channel with any non-opaque pixel."""
    if image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        alpha_extrema = rgba.getchannel("A").getextrema()
        return alpha_extrema[0] < 255
    return False


def composite_on_background(
    image: Image.Image,
    background: Tuple[int, int, int] = WHITE,
) -> Image.Image:
    """Flatten an RGBA image onto an explicit opaque RGB background."""
    rgba = image.convert("RGBA")
    canvas = Image.new("RGB", rgba.size, background)
    canvas.paste(rgba.convert("RGB"), (0, 0), mask=rgba.getchannel("A"))
    return canvas


def resize_preserving_alpha(image: Image.Image, size: Tuple[int, int]) -> Image.Image:
    """Resize an image with LANCZOS while preserving RGBA alpha if present."""
    mode = "RGBA" if has_transparency(image) or image.mode == "RGBA" else image.mode
    prepared = image if image.mode == mode else image.convert(mode)
    return prepared.resize(size, Image.Resampling.LANCZOS)


def image_to_png_bytes(image: Image.Image) -> bytes:
    """Encode image as PNG while preserving RGBA alpha when present."""
    buffer = io.BytesIO()
    prepared = image.convert("RGBA") if (image.mode == "RGBA" or has_transparency(image)) else image.convert("RGB")
    prepared.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()


def export_image_bytes(
    image: Image.Image,
    output_mime: str = "image/png",
    background: Tuple[int, int, int] = WHITE,
) -> Tuple[bytes, str]:
    """Export an image in the requested MIME type, preserving RGBA for PNG/WebP and compositing for JPEG."""
    normalized = (output_mime or "image/png").strip().lower()
    if normalized in {"image/jpeg", "image/jpg"}:
        opaque = composite_on_background(image, background=background) if (image.mode == "RGBA" or has_transparency(image)) else image.convert("RGB")
        return image_to_jpeg_bytes(opaque), "image/jpeg"
    if normalized == "image/webp":
        buffer = io.BytesIO()
        prepared = image.convert("RGBA") if (image.mode == "RGBA" or has_transparency(image)) else image.convert("RGB")
        prepared.save(buffer, format="WEBP", quality=95)
        return buffer.getvalue(), "image/webp"
    return image_to_png_bytes(image), "image/png"


BINARY_MASK_MAX_PIXELS = 4_200_000


def validate_base_and_binary_mask(
    base_bytes: bytes,
    mask_bytes: bytes,
    *,
    max_pixels: int = BINARY_MASK_MAX_PIXELS,
) -> Tuple[bytes, bytes, Tuple[int, int]]:
    """Validate opaque EXIF-normalized base image and matching lossless binary PNG mask.

    Never mutates the original base image: raises ValueError if the base image
    contains transparency so the caller/user can explicitly handle flattening.
    """
    try:
        raw_base = Image.open(io.BytesIO(base_bytes))
        raw_w, raw_h = raw_base.size
        if raw_w <= 0 or raw_h <= 0 or raw_w * raw_h > max_pixels:
            raise ValueError(
                f"Base image ({raw_w}x{raw_h}, {(raw_w * raw_h) / 1_000_000:.2f} MP) exceeds the {max_pixels / 1_000_000:.1f} MP (~2K) limit for binary mask editing."
            )
        raw_base.load()
        base_img = ImageOps.exif_transpose(raw_base)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Invalid base image: {exc}") from exc

    if has_transparency(base_img):
        raise ValueError(
            "Binary mask editing requires an opaque base image. Flatten or composite the transparent source onto a background before masking."
        )

    base_w, base_h = base_img.size
    if base_w * base_h > max_pixels:
        raise ValueError(
            f"Base image ({base_w}x{base_h}, {(base_w * base_h) / 1_000_000:.2f} MP) exceeds the {max_pixels / 1_000_000:.1f} MP (~2K) limit for binary mask editing."
        )

    try:
        raw_mask = Image.open(io.BytesIO(mask_bytes))
        if raw_mask.format != "PNG":
            raise ValueError("Binary mask must be a lossless PNG image.")
        mw, mh = raw_mask.size
        if mw <= 0 or mh <= 0 or mw * mh > max_pixels:
            raise ValueError(
                f"Mask dimensions ({mw}x{mh}) exceed the {max_pixels / 1_000_000:.1f} MP (~2K) limit."
            )
        raw_mask.load()
        mask_img = ImageOps.exif_transpose(raw_mask)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Invalid mask image: {exc}") from exc

    if mask_img.size != (base_w, base_h):
        raise ValueError(
            f"Mask dimensions ({mask_img.width}x{mask_img.height}) must match EXIF-normalized base image dimensions ({base_w}x{base_h})."
        )

    luma = mask_img.convert("L")
    extrema = luma.getextrema()
    if extrema[1] < 128:
        raise ValueError(
            "Binary mask selection is empty. Paint white over the region you want to edit."
        )

    # Normalize to strict 0/255 lossless PNG mask (white=edit, black=preserve)
    binary_mask = luma.point(lambda p: 255 if p >= 128 else 0, mode="L")
    mask_out = io.BytesIO()
    binary_mask.save(mask_out, format="PNG", optimize=True)

    # Re-encode EXIF-normalized opaque base image as PNG if EXIF orientation changed dimensions
    base_out = io.BytesIO()
    base_img.convert("RGB").save(base_out, format="PNG", optimize=True)
    return base_out.getvalue(), mask_out.getvalue(), (base_w, base_h)


def decode_data_url(data_url: str) -> bytes:
    if not isinstance(data_url, str) or "," not in data_url:
        raise ValueError("Invalid image data URL")
    _, encoded = data_url.split(",", 1)
    return base64.b64decode(encoded)


def flood_fill_white(image: Image.Image, tolerance: int = 18) -> Image.Image:
    """Turn a near-white, border-connected background into pure white.

    This is classic image processing, not a segmentation model. It only works
    when Gemini returns a white/off-white background, which is what the prompt
    asks for.
    """
    rgb = image.convert("RGB")
    filled = rgb.copy()
    draw = ImageDraw.Draw(filled)
    width, height = filled.size
    if width < 8 or height < 8:
        return filled

    seeds = [
        (0, 0),
        (width - 1, 0),
        (0, height - 1),
        (width - 1, height - 1),
        (width // 2, 0),
        (width // 2, height - 1),
        (0, height // 2),
        (width - 1, height // 2),
    ]
    for seed in seeds:
        try:
            ImageDraw.floodfill(filled, seed, WHITE, thresh=tolerance)
        except Exception:
            continue
    return filled


def _non_white_bbox(
    image: Image.Image,
    threshold: int = 12,
) -> Optional[Tuple[int, int, int, int]]:
    rgb = image.convert("RGB")
    white = Image.new("RGB", rgb.size, WHITE)
    difference = ImageChops.difference(rgb, white).convert("L")
    mask = difference.point(lambda value: 255 if value > threshold else 0)
    return mask.getbbox()


def _fit_to_box(image: Image.Image, max_width: int, max_height: int) -> Image.Image:
    width, height = image.size
    if width <= 0 or height <= 0:
        return image
    scale = min(max_width / width, max_height / height, 1.0)
    if scale >= 1.0:
        return image
    return image.resize(
        (max(1, int(width * scale)), max(1, int(height * scale))),
        Image.Resampling.LANCZOS,
    )


def normalize_amazon_main(image_bytes: bytes) -> Image.Image:
    loaded = load_image(image_bytes)
    canvas = Image.new("RGB", (AMAZON_CANVAS_SIZE, AMAZON_CANVAS_SIZE), WHITE)
    max_dim = int(AMAZON_CANVAS_SIZE * AMAZON_TARGET_FILL)

    if has_transparency(loaded):
        alpha_bbox = loaded.getchannel("A").getbbox()
        subject = loaded.crop(alpha_bbox) if alpha_bbox else loaded
        subject = _fit_to_box(subject, max_dim, max_dim)
        position = (
            (AMAZON_CANVAS_SIZE - subject.width) // 2,
            (AMAZON_CANVAS_SIZE - subject.height) // 2,
        )
        canvas.paste(subject.convert("RGB"), position, mask=subject.getchannel("A"))
        return canvas

    image = flood_fill_white(loaded)
    bbox = _non_white_bbox(image)
    if bbox:
        image = image.crop(bbox)

    image = _fit_to_box(image, max_dim, max_dim)
    position = (
        (AMAZON_CANVAS_SIZE - image.width) // 2,
        (AMAZON_CANVAS_SIZE - image.height) // 2,
    )
    canvas.paste(image.convert("RGB"), position)
    return canvas


def _safe_hex(value: Optional[str], fallback: str = "#0f172a") -> str:
    if isinstance(value, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", value.strip()):
        return value.strip()
    return fallback


def _load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        try:
            if os.path.exists(path):
                return ImageFont.truetype(path, size=size)
        except Exception:
            continue
    return ImageFont.load_default()


def _wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.ImageFont,
    max_width: int,
) -> List[str]:
    words = str(text or "").split()
    if not words:
        return []
    lines: List[str] = []
    current = words[0]
    for word in words[1:]:
        candidate = f"{current} {word}"
        if draw.textlength(candidate, font=font) <= max_width:
            current = candidate
        else:
            lines.append(current)
            current = word
    lines.append(current)
    return lines


def compose_infographic(
    image_bytes: bytes,
    headline: Optional[str] = None,
    subheadline: Optional[str] = None,
    bullets: Optional[Sequence[str]] = None,
    accent: Optional[str] = None,
    size: int = AMAZON_CANVAS_SIZE,
) -> Image.Image:
    accent = _safe_hex(accent)
    headline = (headline or "Your Product").strip() or "Your Product"
    subheadline = (subheadline or "A better listing starts with a better image.").strip()
    bullet_list = [str(item).strip() for item in (bullets or []) if str(item).strip()]
    if not bullet_list:
        bullet_list = ["Premium quality", "Fast shipping", "100% authentic"]

    # If the image already has alpha transparency, preserve it and composite cleanly onto the card.
    loaded_product = load_image(image_bytes)
    product_has_alpha = has_transparency(loaded_product)
    if product_has_alpha:
        alpha_bbox = loaded_product.getchannel("A").getbbox()
        product = loaded_product.crop(alpha_bbox) if alpha_bbox else loaded_product
    else:
        product = flood_fill_white(loaded_product)
        product_bbox = _non_white_bbox(product)
        if product_bbox:
            product = product.crop(product_bbox)
    product = _fit_to_box(product, int(size * 0.38), int(size * 0.68))

    canvas = Image.new("RGB", (size, size), (248, 248, 245))
    draw = ImageDraw.Draw(canvas)

    panel_width = int(size * 0.54)
    draw.rectangle([0, 0, panel_width, size], fill=WHITE)

    margin = int(size * 0.075)
    accent_rgb = tuple(int(accent.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
    draw.rounded_rectangle(
        [margin, margin, margin + int(size * 0.18), margin + int(size * 0.012)],
        radius=int(size * 0.006),
        fill=accent_rgb,
    )

    headline_font = _load_font(int(size * 0.068), bold=True)
    body_font = _load_font(int(size * 0.028))
    bullet_font = _load_font(int(size * 0.03), bold=True)
    label_font = _load_font(int(size * 0.021), bold=True)

    y = margin + int(size * 0.08)
    for line in _wrap_text(draw, headline, headline_font, panel_width - margin * 2)[:4]:
        draw.text((margin, y), line, font=headline_font, fill=(15, 23, 42))
        y += int(size * 0.078)

    y += int(size * 0.018)
    for line in _wrap_text(draw, subheadline, body_font, panel_width - margin * 2)[:4]:
        draw.text((margin, y), line, font=body_font, fill=(71, 85, 105))
        y += int(size * 0.038)

    y += int(size * 0.045)
    for bullet in bullet_list[:5]:
        radius = int(size * 0.016)
        draw.ellipse(
            [
                margin,
                y,
                margin + radius * 2,
                y + radius * 2,
            ],
            fill=accent_rgb,
        )
        draw.text(
            (margin + radius * 3, y - int(size * 0.002)),
            bullet,
            font=bullet_font,
            fill=(15, 23, 42),
        )
        y += int(size * 0.058)

    draw.text(
        (margin, size - margin - int(size * 0.03)),
        "AMAZON-READY  •  2000 × 2000",
        font=label_font,
        fill=(148, 163, 184),
    )

    card_margin = int(size * 0.05)
    card = [
        panel_width + card_margin,
        card_margin,
        size - card_margin,
        size - card_margin,
    ]
    draw.rounded_rectangle(card, radius=int(size * 0.03), fill=WHITE, outline=(232, 232, 228), width=2)
    product_x = card[0] + (card[2] - card[0] - product.width) // 2
    product_y = card[1] + (card[3] - card[1] - product.height) // 2
    if product_has_alpha:
        canvas.paste(product.convert("RGB"), (product_x, product_y), mask=product.getchannel("A"))
    else:
        canvas.paste(product.convert("RGB"), (product_x, product_y))
    return canvas


def image_to_jpeg_bytes(
    image: Image.Image,
    quality: int = 92,
    max_bytes: int = JPEG_MAX_BYTES,
) -> bytes:
    rgb = image.convert("RGB")
    best = b""
    for current_quality in range(quality, 54, -4):
        buffer = io.BytesIO()
        rgb.save(
            buffer,
            format="JPEG",
            quality=current_quality,
            optimize=True,
            progressive=True,
            subsampling=1,
        )
        best = buffer.getvalue()
        if len(best) <= max_bytes:
            return best
    return best


def make_shopify_hero(image_bytes: bytes) -> Dict[str, Any]:
    """Normalize a generated product photo to Shopify's recommended 2048x2048 1:1 JPEG."""
    loaded = load_image(image_bytes)
    source = composite_on_background(loaded, WHITE) if has_transparency(loaded) else loaded.convert("RGB")
    image = ImageOps.fit(
        source,
        (SHOPIFY_CANVAS_SIZE, SHOPIFY_CANVAS_SIZE),
        method=Image.Resampling.LANCZOS,
    )
    data = image_to_jpeg_bytes(image, quality=90, max_bytes=SHOPIFY_JPEG_MAX_BYTES)
    return {
        "data_url": f"data:image/jpeg;base64,{base64.b64encode(data).decode('utf-8')}",
        "width": image.width,
        "height": image.height,
        "mime_type": "image/jpeg",
        "bytes": len(data),
        "mode": "shopify_hero",
    }


def make_amazon_main(image_bytes: bytes) -> Dict[str, Any]:
    image = normalize_amazon_main(image_bytes)
    data = image_to_jpeg_bytes(image)
    return {
        "data_url": f"data:image/jpeg;base64,{base64.b64encode(data).decode('utf-8')}",
        "width": image.width,
        "height": image.height,
        "mime_type": "image/jpeg",
        "bytes": len(data),
        "mode": "amazon_main",
    }


def make_infographic(
    image_bytes: bytes,
    headline: Optional[str] = None,
    subheadline: Optional[str] = None,
    bullets: Optional[Sequence[str]] = None,
    accent: Optional[str] = None,
) -> Dict[str, Any]:
    image = compose_infographic(
        image_bytes,
        headline=headline,
        subheadline=subheadline,
        bullets=bullets,
        accent=accent,
    )
    data = image_to_jpeg_bytes(image)
    return {
        "data_url": f"data:image/jpeg;base64,{base64.b64encode(data).decode('utf-8')}",
        "width": image.width,
        "height": image.height,
        "mime_type": "image/jpeg",
        "bytes": len(data),
        "mode": "infographic",
    }
