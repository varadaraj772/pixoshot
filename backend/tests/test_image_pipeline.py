"""Tests for RGBA transparency preservation in image_pipeline.py."""

import io

from PIL import Image

from image_pipeline import (
    composite_on_background,
    export_image_bytes,
    has_transparency,
    image_to_png_bytes,
    load_image,
    make_amazon_main,
    make_shopify_hero,
    resize_preserving_alpha,
)


def _make_transparent_png_bytes(width: int = 200, height: int = 200) -> bytes:
    img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    # Draw an opaque red square in the center
    for y in range(height // 4, (3 * height) // 4):
        for x in range(width // 4, (3 * width) // 4):
            img.putpixel((x, y), (220, 40, 40, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_transparent_png_preserves_alpha_on_load_and_resize():
    raw = _make_transparent_png_bytes(200, 200)
    loaded = load_image(raw)
    assert loaded.mode == "RGBA"
    assert has_transparency(loaded) is True
    assert loaded.getpixel((0, 0))[3] == 0
    assert loaded.getpixel((100, 100))[3] == 255

    resized = resize_preserving_alpha(loaded, (100, 100))
    assert resized.mode == "RGBA"
    assert has_transparency(resized) is True
    assert resized.getpixel((0, 0))[3] == 0

    png_bytes = image_to_png_bytes(resized)
    reloaded = Image.open(io.BytesIO(png_bytes))
    assert reloaded.mode == "RGBA"
    assert reloaded.getpixel((0, 0))[3] == 0


def test_export_jpeg_composites_onto_explicit_background():
    raw = _make_transparent_png_bytes(100, 100)
    loaded = load_image(raw)
    jpeg_bytes, mime = export_image_bytes(loaded, output_mime="image/jpeg", background=(255, 255, 255))
    assert mime == "image/jpeg"
    jpeg_img = Image.open(io.BytesIO(jpeg_bytes))
    assert jpeg_img.mode == "RGB"
    # Corner (which was alpha=0) must be white, not black
    r, g, b = jpeg_img.getpixel((0, 0))
    assert (r, g, b) == (255, 255, 255)

    flat = composite_on_background(loaded, (240, 240, 240))
    assert flat.getpixel((0, 0)) == (240, 240, 240)


def test_marketplace_amazon_main_and_shopify_hero_with_transparent_input():
    raw = _make_transparent_png_bytes(400, 400)

    amazon = make_amazon_main(raw)
    assert amazon["width"] == 2000
    assert amazon["height"] == 2000
    assert amazon["mime_type"] == "image/jpeg"

    shopify = make_shopify_hero(raw)
    assert shopify["width"] == 2048
    assert shopify["height"] == 2048
    assert shopify["mime_type"] == "image/jpeg"
