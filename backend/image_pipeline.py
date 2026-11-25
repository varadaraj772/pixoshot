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


def load_image(data: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(data))
    image.load()
    return ImageOps.exif_transpose(image).convert("RGBA")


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
    image = flood_fill_white(load_image(image_bytes))
    bbox = _non_white_bbox(image)
    if bbox:
        image = image.crop(bbox)

    max_dim = int(AMAZON_CANVAS_SIZE * AMAZON_TARGET_FILL)
    image = _fit_to_box(image, max_dim, max_dim)
    canvas = Image.new("RGB", (AMAZON_CANVAS_SIZE, AMAZON_CANVAS_SIZE), WHITE)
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

    # The Gemini image should already be a product on white. Normalize it,
    # then place it on a white card on the right side.
    product = flood_fill_white(load_image(image_bytes))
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
    source = load_image(image_bytes).convert("RGB")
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
