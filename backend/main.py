from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Union, Any
from google import genai
from google.genai import types
import base64
import io
from PIL import Image
import os
from datetime import datetime
import json
import requests
import hmac
import hashlib
import re
import time
from collections import defaultdict, deque
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


from dotenv import load_dotenv
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, '.env'))

from database_service import DatabaseService
from image_pipeline import decode_data_url, make_amazon_main, make_infographic, make_shopify_hero
from image_providers import (
    generate_image_with_provider,
    get_provider_for_model,
    get_server_api_key,
)

app = FastAPI(title="Pixoshot API", version="1.0.0")

cors_origins = os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:8000,https://pixoshot.varada.me").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GOOGLE_AI_API_KEY = os.getenv("GOOGLE_AI_API_KEY")
ALLOW_SERVER_FALLBACK_KEYS = os.getenv("ALLOW_SERVER_FALLBACK_KEYS", "true").strip().lower() in {"1", "true", "yes", "on"}
ALLOWED_IMAGE_MODELS = {
    "gemini-3.1-flash-image-preview",
    "gemini-3-pro-image-preview",
    "gpt-image-1",
    "flux-2-pro",
}
LEGACY_ASPECT_RATIO_ALIASES = {
    "square": "1:1",
    "portrait": "4:5",
    "landscape": "16:9",
    "wide": "21:9"
}
MODEL_SUPPORTED_ASPECT_RATIOS = {
    "gemini-3.1-flash-image-preview": {
        "1:1", "4:5", "9:16", "3:4", "2:3", "16:9", "3:2", "4:3"
    },
    "gemini-3-pro-image-preview": {
        "1:1", "4:5", "9:16", "3:4", "2:3", "16:9", "3:2", "4:3"
    },
    "gpt-image-1": {
        "1:1", "3:2", "2:3"
    },
    "flux-2-pro": {
        "1:1", "4:5", "9:16", "3:4", "2:3", "16:9", "3:2", "4:3"
    },
}
MODEL_SUPPORTED_RESOLUTIONS = {
    "gemini-3.1-flash-image-preview": {"512", "1K", "2K", "4K"},
    "gemini-3-pro-image-preview": {"1K", "2K", "4K"},
    "gpt-image-1": {"1K"},
    "flux-2-pro": {"1K", "2K"},
}
ALLOWED_GENERATION_PRESETS = {
    "studio",
    "amazon_main",
    "amazon_lifestyle",
    "infographic",
    "shopify_hero",
}
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(20 * 1024 * 1024)))

# Lightweight in-process guard for endpoints that do not consume credits.
_RATE_LIMITS: Dict[str, deque] = defaultdict(deque)


def enforce_rate_limit(key: str, limit: int, window_seconds: int) -> None:
    now = time.time()
    bucket = _RATE_LIMITS[key]
    while bucket and bucket[0] < now - window_seconds:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait a moment and try again.",
        )
    bucket.append(now)

def normalize_aspect_ratio(aspect_ratio: str) -> str:
    """Normalize legacy and canonical aspect ratio values to canonical `w:h`."""
    if not aspect_ratio:
        return "1:1"
    raw_value = str(aspect_ratio).strip()
    return LEGACY_ASPECT_RATIO_ALIASES.get(raw_value, raw_value)

MODEL_IMAGE_DIMENSIONS = {
    "gemini-3.1-flash-image-preview": {
        "512": {
            "1:1": (512, 512),
            "1:4": (256, 1024),
            "1:8": (192, 1536),
            "2:3": (424, 632),
            "3:2": (632, 424),
            "3:4": (448, 600),
            "4:1": (1024, 256),
            "4:3": (600, 448),
            "4:5": (464, 576),
            "5:4": (576, 464),
            "8:1": (1536, 192),
            "9:16": (384, 688),
            "16:9": (688, 384),
            "21:9": (792, 168),
        },
        "1K": {
            "1:1": (1024, 1024),
            "1:4": (512, 2048),
            "1:8": (384, 3072),
            "2:3": (848, 1264),
            "3:2": (1264, 848),
            "3:4": (896, 1200),
            "4:1": (2048, 512),
            "4:3": (1200, 896),
            "4:5": (928, 1152),
            "5:4": (1152, 928),
            "8:1": (3072, 384),
            "9:16": (768, 1376),
            "16:9": (1376, 768),
            "21:9": (1584, 672),
        },
        "2K": {
            "1:1": (2048, 2048),
            "1:4": (1024, 4096),
            "1:8": (768, 6144),
            "2:3": (1696, 2528),
            "3:2": (2528, 1696),
            "3:4": (1792, 2400),
            "4:1": (4096, 1024),
            "4:3": (2400, 1792),
            "4:5": (1856, 2304),
            "5:4": (2304, 1856),
            "8:1": (6144, 768),
            "9:16": (1536, 2752),
            "16:9": (2752, 1536),
            "21:9": (3168, 1344),
        },
        "4K": {
            "1:1": (4096, 4096),
            "1:4": (2048, 8192),
            "1:8": (1536, 12288),
            "2:3": (3392, 5056),
            "3:2": (5056, 3392),
            "3:4": (3584, 4800),
            "4:1": (8192, 2048),
            "4:3": (4800, 3584),
            "4:5": (3712, 4608),
            "5:4": (4608, 3712),
            "8:1": (12288, 1536),
            "9:16": (3072, 5504),
            "16:9": (5504, 3072),
            "21:9": (6336, 2688),
        },
    },
    "gemini-3-pro-image-preview": {
        "1K": {
            "1:1": (1024, 1024),
            "2:3": (848, 1264),
            "3:2": (1264, 848),
            "3:4": (896, 1200),
            "4:3": (1200, 896),
            "4:5": (928, 1152),
            "5:4": (1152, 928),
            "9:16": (768, 1376),
            "16:9": (1376, 768),
            "21:9": (1584, 672),
        },
        "2K": {
            "1:1": (2048, 2048),
            "2:3": (1696, 2528),
            "3:2": (2528, 1696),
            "3:4": (1792, 2400),
            "4:3": (2400, 1792),
            "4:5": (1856, 2304),
            "5:4": (2304, 1856),
            "9:16": (1536, 2752),
            "16:9": (2752, 1536),
            "21:9": (3168, 1344),
        },
        "4K": {
            "1:1": (4096, 4096),
            "2:3": (3392, 5056),
            "3:2": (5056, 3392),
            "3:4": (3584, 4800),
            "4:3": (4800, 3584),
            "4:5": (3712, 4608),
            "5:4": (4608, 3712),
            "9:16": (3072, 5504),
            "16:9": (5504, 3072),
            "21:9": (6336, 2688),
        },
    },
}

def ensure_data_url_exact_resolution(
    data_url: str,
    model: str,
    aspect_ratio: str,
    requested_resolution: str
) -> Dict[str, Any]:
    """Normalize generated image output to the documented Google preset size."""
    try:
        if not isinstance(data_url, str) or not data_url.startswith("data:") or ";base64," not in data_url:
            return {"url": data_url, "width": None, "height": None, "resized": False}

        model_key = str(model or "").strip()
        resolution_key = str(requested_resolution or "").strip().upper()
        aspect_key = str(aspect_ratio or "").strip()
        target = MODEL_IMAGE_DIMENSIONS.get(model_key, {}).get(resolution_key, {}).get(aspect_key)
        if not target:
            return {"url": data_url, "width": None, "height": None, "resized": False}

        header, encoded = data_url.split(",", 1)
        original_mime = header.replace("data:", "").split(";")[0] or "image/png"
        binary = base64.b64decode(encoded)

        with Image.open(io.BytesIO(binary)) as img:
            width, height = img.size
            target_width, target_height = target
            if width == target_width and height == target_height:
                return {"url": data_url, "width": width, "height": height, "resized": False}

            resample_lanczos = Image.Resampling.LANCZOS if hasattr(Image, "Resampling") else Image.LANCZOS
            resized = img.resize((target_width, target_height), resample=resample_lanczos)

            output_mime = original_mime if original_mime.startswith("image/") else "image/png"
            output = io.BytesIO()
            save_format = "PNG"
            save_kwargs = {"optimize": True}
            if output_mime in {"image/jpeg", "image/jpg"}:
                save_format = "JPEG"
                resized = resized.convert("RGB")
                save_kwargs = {"quality": 95, "optimize": True}
                output_mime = "image/jpeg"
            elif output_mime == "image/webp":
                save_format = "WEBP"
                save_kwargs = {"quality": 95}
            else:
                output_mime = "image/png"

            resized.save(output, format=save_format, **save_kwargs)
            output_b64 = base64.b64encode(output.getvalue()).decode("utf-8")

            return {
                "url": f"data:{output_mime};base64,{output_b64}",
                "width": target_width,
                "height": target_height,
                "resized": True
            }
    except Exception:
        return {"url": data_url, "width": None, "height": None, "resized": False}

# Authentication dependency. Better Auth lives in the Next.js frontend and
# sets an httpOnly cookie; the backend validates it against the shared Postgres
# session table.
SESSION_COOKIE_NAMES = (
    "better-auth.session_token",
    "__Secure-better-auth.session_token",
)


def _session_cookie(request: Request) -> Optional[str]:
    for name in SESSION_COOKIE_NAMES:
        value = request.cookies.get(name)
        if value:
            return value
    return None


def _byok_key_from_cookie(request: Request, provider: str) -> Optional[str]:
    """Decrypt the httpOnly `pixoshot_byok` cookie and return the key for `provider`."""
    raw_cookie = request.cookies.get("pixoshot_byok")
    if not raw_cookie:
        return None
    secret = (os.getenv("BYOK_COOKIE_SECRET") or os.getenv("BETTER_AUTH_SECRET") or "").strip()
    if not secret:
        if (os.getenv("ENVIRONMENT") or "").strip().lower() in {"development", "test"}:
            secret = "dev-only-insecure-secret-change-me"
        else:
            return None
    try:
        parts = raw_cookie.split(".")
        if len(parts) != 3:
            return None

        def _b64url_decode(val: str) -> bytes:
            return base64.urlsafe_b64decode(val + "=" * (-len(val) % 4))

        iv = _b64url_decode(parts[0])
        tag = _b64url_decode(parts[1])
        ciphertext = _b64url_decode(parts[2])
        key = hashlib.sha256(secret.encode("utf-8")).digest()
        plaintext = AESGCM(key).decrypt(iv, ciphertext + tag, None)
        payload = json.loads(plaintext.decode("utf-8"))
        if isinstance(payload, dict):
            val = str(payload.get(provider) or "").strip()
            return val or None
    except Exception:
        return None
    return None


async def get_current_user(request: Request):
    token = _session_cookie(request)
    if not token:
        raise HTTPException(status_code=401, detail="Sign in to continue")
    user = DatabaseService.verify_session_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Your session has expired. Please sign in again.")
    return user


async def get_current_user_optional(request: Request):
    """Optional authentication - returns user if authenticated, None if not."""
    token = _session_cookie(request)
    if not token:
        return None
    return DatabaseService.verify_session_token(token)

if not GOOGLE_AI_API_KEY:
    print("WARNING: GOOGLE_AI_API_KEY not found in environment variables")

# Templates data
TEMPLATES = [
    {
        "id": "ecommerce",
        "name": "E-commerce Clean",
        "description": "Perfect white background with professional lighting",
        "icon": "🛍️",
        "prompt": "A high-resolution, studio-lit product photograph on a pristine white background. Professional e-commerce style with soft, even lighting that eliminates harsh shadows. The product is perfectly centered with crystal-clear focus and accurate natural colors.",
        "color": "emerald"
    },
    {
        "id": "floating_gravity",
        "name": "Floating Gravity",
        "description": "Clean gravity-defying air-suspended composition",
        "icon": "☁️",
        "prompt": "A professional product photograph with a gravity-defying composition. The product is suspended in mid-air against a clean, minimalist background. Soft, multi-directional studio lighting eliminates harsh shadows and creates a weightless, ethereal feel. High-end commercial aesthetic with perfect focus and sharp details.",
        "color": "blue"
    },
    {
        "id": "glass_refraction",
        "name": "Glass & Refraction",
        "description": "Premium light refraction and caustics for glassware",
        "icon": "🥂",
        "prompt": "A luxury product photograph specialized for glassware and liquids. Premium studio lighting creates beautiful refractions and caustic light patterns. Crystal-clear focus on the product with elegant highlights on edges and polished surfaces. Dramatic yet clean lighting setup that emphasizes transparency and quality.",
        "color": "amber"
    },
    {
        "id": "hard_shadow_trendy",
        "name": "Hard Shadow Trendy",
        "description": "High-contrast editorial with sharp geometric shadows",
        "icon": "🌓",
        "prompt": "A trendy, high-contrast product photograph with sharp, dramatic shadows. The product is placed on a minimalist geometric platform under a strong, single-point light source. Bold composition with deep shadows and bright highlights, creating a modern architectural feel. Professional editorial aesthetic.",
        "color": "slate"
    },
    {
        "id": "acrylic_block_stack",
        "name": "Acrylic Block Stack",
        "description": "Sophisticated multi-layered shot on acrylic platforms",
        "icon": "🧊",
        "prompt": "A sophisticated product photograph with the item elevated on stacked, transparent acrylic blocks. Multi-layered lighting creates clean reflections and depth through the blocks. Modern, clean aesthetic with a focus on material contrast and elegant height variation. Professional studio production.",
        "color": "cyan"
    },
    {
        "id": "monochrome_tone",
        "name": "Monochrome Tone",
        "description": "Elegant tone-on-tone branding setup",
        "icon": "🎨",
        "prompt": "An elegant monochromatic product photograph where the product and background share the exact same color palette. Sophisticated lighting uses highlights and subtle shadows to create separation and depth. High-end branding aesthetic that emphasizes form and silhouette through color harmony.",
        "color": "indigo"
    },
    {
        "id": "cosmetic_texture",
        "name": "Cosmetic Texture",
        "description": "Product shown with a professional texture smear",
        "icon": "🧴",
        "prompt": "A professional beauty product photograph showcasing the item alongside a perfect, artistic smear of its own texture (cream, gel, or liquid). Elegant studio lighting highlights the texture's consistency and the product's premium packaging. Sophisticated composition common in high-end skincare marketing.",
        "color": "rose"
    },
    {
        "id": "frosted_diffusion",
        "name": "Frosted Diffusion",
        "description": "Soft luxury aesthetic using frosted glass surfaces",
        "icon": "🌫️",
        "prompt": "A luxury product photograph using frosted glass and diffused surfaces. The product is placed on or behind high-quality frosted materials, creating a soft, ethereal glow. Sophisticated backlighting emphasizes shape and color with a gentle, premium diffusion. Dreamy yet sharp and professional aesthetic.",
        "color": "emerald"
    },
    {
        "id": "soft_gradient_cove",
        "name": "Soft Gradient Cove",
        "description": "Smooth atmospheric gradients on an infinity cove",
        "icon": "🌈",
        "prompt": "A professional product photograph on a seamless infinity cove with beautiful, smooth color gradients in the lighting. The atmosphere is soft and inviting, with elegant light fall-off. Perfect for clean lifestyle integration or modern catalog shots. High-quality commercial lighting setup.",
        "color": "purple"
    },
    {
        "id": "top_down_flatlay",
        "name": "Top-Down Flatlay",
        "description": "Symmetrical professional overhead arrangement",
        "icon": "📏",
        "prompt": "A perfectly symmetrical top-down (flatlay) product photograph. The product is arranged with professional precision alongside complementary accessories or tools. Clean, even lighting with minimal shadows. Organized, high-quality composition perfect for social media and editorial spreads.",
        "color": "orange"
    },
    {
        "id": "mirrored_symmetry",
        "name": "Mirrored Symmetry",
        "description": "High-gloss surface with perfect reflections",
        "icon": "🪞",
        "prompt": "A stunning product photograph on a high-gloss mirrored surface, creating a perfect vertical reflection. Professional studio lighting emphasizes the symmetry and polished finish. Sleek, modern aesthetic with crystal-clear reflections and sophisticated light control. High-impact commercial look.",
        "color": "blue"
    }
]

@app.get("/")
async def root():
    return {"message": "Pixoshot API is running"}


@app.get("/health")
async def health():
    return {"status": "ok"}

@app.get("/templates")
async def get_templates():
    return TEMPLATES

@app.post("/improve-prompt")
async def improve_prompt(
    request: Request,
    prompt: str = Form(...),
    api_key: Optional[str] = Form(None),
    current_user: Optional[dict] = Depends(get_current_user_optional)
):
    try:
        user_api_key = (api_key or "").strip() or _byok_key_from_cookie(request, "gemini")
        if not user_api_key and not current_user:
            raise HTTPException(
                status_code=401,
                detail="Authentication required. Sign in or provide your own API key."
            )

        # Configure API
        final_api_key = user_api_key or GOOGLE_AI_API_KEY
        if not final_api_key:
            raise HTTPException(status_code=400, detail="API key is required")

        if not user_api_key:
            forwarded_for = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
            client_host = forwarded_for or (request.client.host if request.client else "unknown")
            user_id = current_user["uid"] if current_user else "anon"
            enforce_rate_limit(f"improve_prompt:{user_id}:{client_host}", 20, 3600)

        client = genai.Client(api_key=final_api_key)

        # Create improvement prompt
        improvement_prompt = f"""
        You are a professional product photography expert. Please improve and enhance the following product photography prompt to make it more detailed, professional, and effective for AI image generation.

        Original prompt: "{prompt}"

        Please provide an improved version that includes:
        1. More specific lighting details
        2. Better composition descriptions
        3. Professional photography terminology
        4. Enhanced visual details
        5. Better color and mood descriptions
        6. Technical photography aspects

        Return only the improved prompt, nothing else.
        """

        # Generate improved prompt
        improve_model = os.getenv("PROMPT_IMPROVE_MODEL", "gemini-2.5-flash")
        result = client.models.generate_content(
            model=improve_model,
            contents=improvement_prompt,
        )

        if hasattr(result, 'text') and result.text:
            improved_prompt = result.text.strip()
        else:
            raise HTTPException(status_code=500, detail="Failed to generate improved prompt")

        return {
            "success": True,
            "original_prompt": prompt,
            "improved_prompt": improved_prompt
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error improving prompt: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to improve prompt: {str(e)}")


# User Templates Endpoints
@app.get("/user-templates")
async def get_user_templates(current_user: dict = Depends(get_current_user)):
    return DatabaseService.get_user_templates(current_user['uid'])

@app.post("/user-templates")
async def save_user_template(data: dict, current_user: dict = Depends(get_current_user)):
    return DatabaseService.save_user_template(current_user['uid'], data)

@app.delete("/user-templates/{template_id}")
async def delete_user_template(template_id: str, current_user: dict = Depends(get_current_user)):
    return {"success": DatabaseService.delete_user_template(template_id, current_user['uid'])}

def get_color_name(hex_str: str) -> str:
    hex_str = hex_str.strip().lower()
    if hex_str == "white" or hex_str == "black":
        return hex_str
    if not hex_str.startswith("#"):
        return hex_str

    clean_hex = hex_str.lstrip("#")

    # Common mappings
    colors = {
        "white": (255, 255, 255),
        "black": (0, 0, 0),
        "gray": (128, 128, 128),
        "red": (255, 0, 0),
        "green": (0, 128, 0),
        "blue": (0, 0, 255),
        "yellow": (255, 255, 0),
        "orange": (255, 165, 0),
        "purple": (128, 0, 128),
        "pink": (255, 192, 203),
        "brown": (165, 42, 42),
        "cyan": (0, 255, 255),
        "magenta": (255, 0, 255),
        "lime": (0, 255, 0),
        "olive": (128, 128, 0),
        "teal": (0, 128, 128),
        "navy": (0, 0, 128),
        "maroon": (128, 0, 0),
        "silver": (192, 192, 192),
        "gold": (255, 215, 0),
        "beige": (245, 245, 220),
        "ivory": (255, 255, 240),
        "khaki": (240, 230, 140),
        "plum": (221, 160, 221),
        "lavender": (230, 230, 250),
        "coral": (255, 127, 80),
        "salmon": (250, 128, 114),
        "crimson": (220, 20, 60),
        "turquoise": (64, 224, 208),
        "violet": (238, 130, 238),
        "indigo": (75, 0, 130),
        "apricot": (251, 206, 177),
        "mustard": (255, 219, 88),
        "terracotta": (226, 114, 91),
        "bronze": (205, 127, 50),
        "copper": (184, 115, 51),
        "peach": (255, 218, 185),
        "mint": (152, 255, 152),
        "sage": (188, 184, 138),
        "emerald": (80, 200, 120),
        "sky blue": (135, 206, 235),
        "charcoal": (54, 69, 79),
    }

    try:
        if len(clean_hex) == 3:
            r = int(clean_hex[0] * 2, 16)
            g = int(clean_hex[1] * 2, 16)
            b = int(clean_hex[2] * 2, 16)
        elif len(clean_hex) == 6:
            r = int(clean_hex[0:2], 16)
            g = int(clean_hex[2:4], 16)
            b = int(clean_hex[4:6], 16)
        else:
            return hex_str
    except ValueError:
        return hex_str

    min_dist = float('inf')
    closest_name = hex_str
    for name, rgb in colors.items():
        dist = (r - rgb[0])**2 + (g - rgb[1])**2 + (b - rgb[2])**2
        if dist < min_dist:
            min_dist = dist
            closest_name = name

    return closest_name

@app.post("/generate")
async def generate_images(
    request: Request,
    image: Optional[UploadFile] = File(None),
    images: Optional[Union[List[UploadFile], UploadFile]] = File(None),
    images_bracket: Optional[Union[List[UploadFile], UploadFile]] = File(None, alias="images[]"),
    template_id: Optional[str] = Form(None),
    use_custom_prompt: Optional[str] = Form("false"),
    custom_prompt: Optional[str] = Form(None),
    image_count: Optional[str] = Form("1"),
    aspect_ratio: str = Form("1:1"),
    resolution: str = Form("1K"),
    image_quality: str = Form("high"),
    model: str = Form("gemini-3.1-flash-image-preview"),
    background_color: Optional[str] = Form("white"),
    preset: str = Form("studio"),
    infographic_headline: Optional[str] = Form(None),
    infographic_subheadline: Optional[str] = Form(None),
    infographic_bullets: Optional[str] = Form(None),
    infographic_accent: Optional[str] = Form("#0f172a"),
    api_key: Optional[str] = Form(None),
    current_user: Optional[dict] = Depends(get_current_user_optional)
):
    try:
        def _coerce_uploads(value: Optional[Union[List[UploadFile], UploadFile]]) -> List[UploadFile]:
            if value is None:
                return []
            if isinstance(value, list):
                return [item for item in value if item is not None]
            return [value]

        normalized_template_id = str(template_id or "").strip()
        normalized_preset = str(preset or "studio").strip().lower()
        if normalized_preset not in ALLOWED_GENERATION_PRESETS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported preset '{preset}'. Allowed values: {', '.join(sorted(ALLOWED_GENERATION_PRESETS))}"
            )
        if not normalized_template_id and normalized_preset not in {"amazon_main", "infographic", "shopify_hero"}:
            raise HTTPException(status_code=400, detail="template_id is required")

        try:
            parsed_image_count = int(str(image_count or "1").strip())
        except Exception:
            raise HTTPException(status_code=400, detail="image_count must be a valid integer")

        use_custom_prompt_flag = str(use_custom_prompt or "false").strip().lower() in {"1", "true", "yes", "on"}

        input_images = _coerce_uploads(images) + _coerce_uploads(images_bracket)
        if image:
            input_images.append(image)
        if not input_images:
            raise HTTPException(status_code=400, detail="At least one image file is required")
        if len(input_images) > 10:
            raise HTTPException(status_code=400, detail="Maximum 10 input images per request")

        # Validate image files
        for uploaded_image in input_images:
            if not uploaded_image or not (uploaded_image.content_type or "").startswith('image/'):
                raise HTTPException(status_code=400, detail="All files must be images")

        # Marketplace presets are generated by Gemini/configured model and
        # post-processed to platform dimensions (2000x2000 Amazon, 2048x2048 Shopify).
        is_marketplace_preset = normalized_preset in {"amazon_main", "infographic", "shopify_hero"}
        requested_count = 1 if is_marketplace_preset else max(1, min(parsed_image_count, 3))

        if model not in ALLOWED_IMAGE_MODELS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported model '{model}'. Allowed values: {', '.join(sorted(ALLOWED_IMAGE_MODELS))}"
            )

        provider = get_provider_for_model(model)
        user_api_key = (api_key or "").strip() or _byok_key_from_cookie(request, provider)
        server_api_key = get_server_api_key(provider) if ALLOW_SERVER_FALLBACK_KEYS else None
        final_api_key = user_api_key or server_api_key
        if not final_api_key:
            raise HTTPException(
                status_code=401,
                detail=f"API key is required for provider '{provider}' (model '{model}'). Add your own API key in Settings."
            )

        allowed_resolutions = MODEL_SUPPORTED_RESOLUTIONS.get(model, set())
        if is_marketplace_preset:
            normalized_aspect_ratio = "1:1"
            normalized_resolution = "2K" if "2K" in allowed_resolutions else "1K"
        else:
            normalized_aspect_ratio = normalize_aspect_ratio(aspect_ratio)
            allowed_ratios = MODEL_SUPPORTED_ASPECT_RATIOS.get(model, set())
            if normalized_aspect_ratio not in allowed_ratios:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Aspect ratio '{aspect_ratio}' is not supported for model '{model}'. "
                        f"Allowed values: {', '.join(sorted(allowed_ratios))}"
                    )
                )

            normalized_resolution = str(resolution).strip().upper()
            if normalized_resolution not in allowed_resolutions:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Resolution '{resolution}' is not supported for model '{model}'. "
                        f"Allowed values: {', '.join(sorted(allowed_resolutions))}"
                    )
                )

        # Read and process all input images
        image_inputs = []
        seen_input_hashes = set()
        for uploaded_image in input_images:
            image_data = await uploaded_image.read()
            if len(image_data) > MAX_UPLOAD_BYTES:
                raise HTTPException(
                    status_code=400,
                    detail=f"Each image must be smaller than {MAX_UPLOAD_BYTES // (1024 * 1024)}MB"
                )
            image_hash = hashlib.sha256(image_data).hexdigest()
            if image_hash in seen_input_hashes:
                continue
            seen_input_hashes.add(image_hash)
            image_b64 = base64.b64encode(image_data).decode('utf-8')
            image_inputs.append({
                "filename": uploaded_image.filename or "uploaded_image.jpg",
                "content_type": uploaded_image.content_type,
                "image_b64": image_b64,
                "bytes": image_data,
            })

        if not image_inputs:
            raise HTTPException(status_code=400, detail="At least one unique image file is required")

        # Construct final prompt with template / preset logic.
        base_prompt = ""
        template = None
        template_name = "Professional Product Photography"

        if normalized_preset in {"amazon_main", "infographic"}:
            template_name = "Amazon Main" if normalized_preset == "amazon_main" else "Infographic Base"
            base_prompt = (
                "Use the provided product image. Create a marketplace listing image on a pure white "
                "background (RGB 255, 255, 255). Preserve the product exactly: shape, proportions, "
                "label text, logo, colors, materials, reflections, and packaging. Do not add props, "
                "text, watermarks, borders, or extra objects. Do not restyle the product. Show the "
                "entire product, centered, with clean white space around it. This image must be "
                "suitable for an Amazon or Shopify product listing."
            )
        elif use_custom_prompt_flag and custom_prompt:
            base_prompt = custom_prompt
            template_name = "Custom Prompt"
        else:
            template = next((t for t in TEMPLATES if t["id"] == normalized_template_id), None)
            if not template and current_user:
                # Check user templates
                user_templates = DatabaseService.get_user_templates(current_user['uid'])
                # user_template IDs may arrive as numbers; compare as strings
                template = next((t for t in user_templates if str(t.get("id")) == normalized_template_id), None)

            if template:
                base_prompt = template.get("prompt", "Professional product photography")
                template_name = template.get("name") or template_name
            else:
                base_prompt = "Professional product photography"

        if normalized_preset == "amazon_lifestyle":
            template_name = "Amazon Lifestyle"
            base_prompt = (
                "Create a premium lifestyle scene for this product, not a plain white-background packshot. "
                "Place the product in a natural, aspirational setting with realistic lighting, "
                "clear product visibility, and generous negative space for listing text. "
                f"{base_prompt}"
            )
        elif normalized_preset == "shopify_hero":
            template_name = "Shopify Hero"
            base_prompt = (
                "Use the provided product image. Create a clean, high-converting Shopify product "
                "photo on a soft neutral studio backdrop (subtle light grey or warm off-white "
                "surface) with softbox lighting and a natural contact shadow. Center the entire "
                "product with clean margins (~75-80% frame fill) so it aligns cleanly in 1:1 "
                "collection grids and supports product zoom. Preserve the product's exact shape, "
                "label text, logo, colors, and materials."
            )

        # Apply background color replacement/append for creative presets only.
        bg_col = str(background_color or "white").strip().lower()
        if not is_marketplace_preset and bg_col != "white":
            color_name = get_color_name(bg_col)
            pattern = re.compile(r'pristine white background|white background', re.IGNORECASE)
            if pattern.search(base_prompt):
                base_prompt = pattern.sub(f"solid {color_name} background", base_prompt)
            else:
                base_prompt += f" The background is solid {color_name}."

        if is_marketplace_preset:
            final_prompt = (
                f"{base_prompt} Output a {normalized_aspect_ratio} image at "
                f"{normalized_resolution} resolution."
            )
        else:
            final_prompt = (
                f"Using the provided product image, create a professional product photoshoot: {base_prompt}. "
                f"Maintain the original product's appearance, colors, and proportions exactly. "
                f"Generate a {image_quality}-quality, commercial-grade photograph in {normalized_aspect_ratio} "
                f"aspect ratio at {normalized_resolution} resolution suitable for marketing and e-commerce use."
            )

        print(f"DEBUG: received background_color={background_color}")
        print(f"DEBUG: base_prompt={base_prompt}")
        print(f"DEBUG: Using prompt: {final_prompt}")

        # Generate images via unified provider dispatcher
        generated_images = []
        for input_index, input_image in enumerate(image_inputs):
            for i in range(requested_count):
                try:
                    print(
                        f"Generating image {i + 1}/{requested_count} for input "
                        f"{input_index + 1}/{len(image_inputs)} with {model}..."
                    )
                    out_bytes, mime_type = await generate_image_with_provider(
                        model=model,
                        api_key=final_api_key,
                        prompt=final_prompt,
                        image_bytes=input_image["bytes"],
                        mime_type=input_image["content_type"],
                        aspect_ratio=normalized_aspect_ratio,
                        resolution=normalized_resolution,
                        quality=image_quality,
                    )
                    image_b64_str = base64.b64encode(out_bytes).decode("utf-8")
                    try:
                        with Image.open(io.BytesIO(out_bytes)) as model_img:
                            print(
                                f"Model output resolution: "
                                f"{model_img.width}x{model_img.height} "
                                f"(requested {normalized_resolution}, aspect {normalized_aspect_ratio})"
                            )
                    except Exception as img_meta_err:
                        print(f"Could not read model output resolution: {img_meta_err}")

                    generated_images.append({
                        "id": f"{datetime.now().timestamp()}_{input_index}_{i}",
                        "url": f"data:{mime_type};base64,{image_b64_str}",
                        "template": template_name,
                        "template_id": normalized_template_id,
                        "aspect_ratio": normalized_aspect_ratio,
                        "resolution": normalized_resolution,
                        "quality": image_quality,
                        "model": model,
                        "preset": normalized_preset,
                        "timestamp": datetime.now().isoformat(),
                        "isFavorite": False,
                        "source_input_index": input_index,
                        "source_input_name": input_image["filename"]
                    })

                except Exception as e:
                    print(f"Error generating image {i + 1}: {str(e)}")
                    import traceback
                    traceback.print_exc()
                    continue

        if not generated_images:
            print("No valid images generated")
            raise HTTPException(
                status_code=502,
                detail=(
                    "The AI couldn't render this product. Try again, or switch to another "
                    "product photo or model. You were not charged for this attempt."
                )
            )

        # Marketplace presets get a deterministic 2000x2000 post-process.
        if is_marketplace_preset:
            bullets = [
                item.strip()
                for item in str(infographic_bullets or "").split(",")
                if item.strip()
            ]
            for image in generated_images:
                raw_image = decode_data_url(image["url"])
                if normalized_preset == "amazon_main":
                    processed = make_amazon_main(raw_image)
                    image["template"] = "Amazon Main"
                    image["template_id"] = normalized_template_id or normalized_preset
                    image["export_name"] = (
                        f"{os.path.splitext(image.get('source_input_name') or 'product')[0]}_amazon_main.jpg"
                    )
                elif normalized_preset == "shopify_hero":
                    processed = make_shopify_hero(raw_image)
                    image["template"] = "Shopify Hero"
                    image["template_id"] = normalized_template_id or normalized_preset
                    image["export_name"] = (
                        f"{os.path.splitext(image.get('source_input_name') or 'product')[0]}_shopify_hero.jpg"
                    )
                else:
                    processed = make_infographic(
                        raw_image,
                        headline=infographic_headline,
                        subheadline=infographic_subheadline,
                        bullets=bullets,
                        accent=infographic_accent,
                    )
                    image["template"] = "Infographic"
                    image["template_id"] = normalized_template_id or normalized_preset
                    image["export_name"] = (
                        f"{os.path.splitext(image.get('source_input_name') or 'product')[0]}_infographic.jpg"
                    )
                image["url"] = processed["data_url"]
                image["width"] = processed["width"]
                image["height"] = processed["height"]
                image["bytes"] = processed["bytes"]
                image["aspect_ratio"] = "1:1"
                image["resolution"] = f"{processed['width']}x{processed['height']}"
                image["quality"] = "marketplace"
                image["preset"] = normalized_preset
        else:
            # Enforce requested resolution by upscaling when model returns lower dimensions.
            for image in generated_images:
                if str(image.get("id", "")).startswith("placeholder_"):
                    continue
                adjusted = ensure_data_url_exact_resolution(
                    image.get("url"),
                    model,
                    normalized_aspect_ratio,
                    normalized_resolution
                )
                image["url"] = adjusted.get("url", image.get("url"))
                if adjusted.get("width"):
                    image["width"] = adjusted["width"]
                if adjusted.get("height"):
                    image["height"] = adjusted["height"]
                image["resized"] = bool(adjusted.get("resized", False))
                if image.get("width") and image.get("height"):
                    print(
                        f"Final output resolution: {image['width']}x{image['height']} "
                        f"(requested {normalized_resolution}, resized={image.get('resized', False)})"
                    )

        # Optionally save metadata if user is authenticated and DB is configured
        if current_user:
            try:
                user_id = current_user['uid']
                saved_image_ids = []
                for img in generated_images:
                    image_doc = {
                        'template': img['template'],
                        'aspectRatio': img['aspect_ratio'],
                        'quality': img['quality'],
                        'model': img.get('model'),
                        'isFavorite': False,
                        'originalImageName': img.get('source_input_name') or 'uploaded_image.jpg'
                    }
                    saved_image = DatabaseService.save_image(user_id, image_doc)
                    saved_image_ids.append(saved_image['id'])

                generation_doc = {
                    'template': template_name,
                    'imageCount': len(generated_images),
                    'originalImage': image_inputs[0]["filename"] if image_inputs else 'uploaded_image.jpg',
                    'model': model,
                    'imageIds': saved_image_ids
                }
                DatabaseService.save_generation(user_id, generation_doc)
            except HTTPException:
                raise
            except Exception:
                # Don't fail the request if optional persistence fails.
                pass

        return {
            "success": True,
            "images": generated_images,
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Unexpected error: {str(e)}")
        import traceback
        traceback.print_exc()
        return {
            "success": False,
            "images": [],
            "error": str(e)
        }

# Pydantic models for Firebase operations
class UserCreate(BaseModel):
    name: str
    email: str
    picture: Optional[str] = None

class ImageData(BaseModel):
    url: str
    template: str
    aspectRatio: str
    quality: str
    model: Optional[str] = None
    isFavorite: bool = False
    originalImageName: str

class GenerationData(BaseModel):
    template: str
    imageCount: int
    originalImage: str
    model: Optional[str] = None
    imageIds: List[str]

class UpdateNameData(BaseModel):
    name: str

class LegalConsentRequest(BaseModel):
    version: str
    documents: Optional[List[str]] = None
    policySnapshot: Optional[Dict[str, Any]] = None


LEGAL_CONSENT_TERMS_EFFECTIVE_DATE = "November 15, 2026"
LEGAL_CONSENT_PRIVACY_EFFECTIVE_DATE = "November 15, 2026"
LEGAL_CONSENT_DOCUMENT_SNAPSHOT = {
    "terms": {
        "path": "/terms",
        "title": "Terms of Service",
        "effectiveDate": LEGAL_CONSENT_TERMS_EFFECTIVE_DATE,
        "sections": [
            {
                "type": "paragraph",
                "text": "By accessing or using Pixoshot, you agree to these Terms of Service. If you do not agree, do not use the service."
            },
            {"type": "heading", "text": "Use of Service"},
            {
                "type": "bullets",
                "items": [
                    "You agree to use Pixoshot only for lawful purposes.",
                    "You are responsible for content you upload and generate.",
                    "You must not misuse or attempt to disrupt service operations."
                ]
            },
            {"type": "heading", "text": "Local Storage and Exports"},
            {
                "type": "paragraph",
                "text": "Generated images are stored in your browser on this device and are not saved to our servers. You are responsible for downloading and backing up any images you want to keep. Clearing browser data removes the local gallery."
            },
            {
                "type": "paragraph",
                "text": "You are responsible for reviewing each output before publishing it. Marketplace rules change, and Pixoshot does not guarantee acceptance by Amazon, Shopify, or any other platform. Do not use generated images to misrepresent a product."
            },
            {"type": "heading", "text": "Pricing and Credits"},
            {
                "type": "paragraph",
                "text": "Credit purchases are non-refundable to the maximum extent permitted by law, except where a refund is required by applicable law or the payment provider's mandatory dispute process."
            },
            {
                "type": "bullets",
                "items": [
                    "Credit packs are sold as digital usage credits and are consumed when generation runs.",
                    "Fees, taxes, and payment processor charges may be deducted from receipts.",
                    "Bonus credits, promotions, and discounts may change or end at any time."
                ]
            },
            {"type": "heading", "text": "Image Output and Resolution"},
            {
                "type": "paragraph",
                "text": "Output image dimensions are based on model presets, aspect ratio, and resolution settings. The service may normalize, resize, or upscale images to match supported preset dimensions. Exact pixel dimensions are not guaranteed by the model itself."
            },
            {
                "type": "bullets",
                "items": [
                    "Available aspect ratios and resolutions depend on the selected model.",
                    "The final image may be adjusted after generation to match documented presets.",
                    "Visual quality and fidelity can vary depending on the prompt, model, and source image."
                ]
            },
            {"type": "heading", "text": "Intellectual Property"},
            {
                "type": "paragraph",
                "text": "Pixoshot and its branding are owned by us. You retain rights to content you upload, subject to applicable laws and third-party rights."
            },
            {"type": "heading", "text": "Disclaimer"},
            {
                "type": "paragraph",
                "text": 'The service is provided "as is" and "as available" without warranties of any kind.'
            },
            {"type": "heading", "text": "Limitation of Liability"},
            {
                "type": "paragraph",
                "text": "To the maximum extent permitted by law, Pixoshot is not liable for indirect, incidental, or consequential damages arising from use of the service."
            },
            {"type": "heading", "text": "Changes"},
            {
                "type": "paragraph",
                "text": "We may update these terms from time to time. Continued use after updates means you accept the revised terms."
            },
            {"type": "heading", "text": "Contact"},
            {
                "type": "paragraph",
                "text": "For legal questions, contact: varadarj277@gmail.com"
            }
        ]
    },
    "privacy": {
        "path": "/privacy",
        "title": "Privacy Policy",
        "effectiveDate": LEGAL_CONSENT_PRIVACY_EFFECTIVE_DATE,
        "sections": [
            {
                "type": "paragraph",
                "text": 'Pixoshot ("we", "our", "us") provides AI product image generation and marketplace-ready export tools. This policy explains what data we collect, why we collect it, and how we use and protect it.'
            },
            {"type": "heading", "text": "Information We Collect"},
            {"type": "paragraph", "text": "We may collect the following:"},
            {
                "type": "bullets",
                "items": [
                    "Account details such as name, email, and profile image from sign-in providers.",
                    "Generation metadata such as template, model, resolution, credits used, and timestamps.",
                    "Billing records needed to process credit purchases and comply with tax law."
                ]
            },
            {"type": "heading", "text": "Image Handling"},
            {
                "type": "paragraph",
                "text": 'Pixoshot is designed to be local-first. Product images you upload are processed in memory to produce your requested output, then returned to your browser. We do not store your original or generated images in our database.'
            },
            {
                "type": "bullets",
                "items": [
                    "Local gallery: Generated images are kept in your browser's local storage on this device. Use the download or ZIP export button to keep a permanent copy.",
                    "No cloud image storage: We do not sync images to Google Drive or any other cloud drive. You choose where to save your downloads."
                ]
            },
            {"type": "heading", "text": "Personal API Keys"},
            {
                "type": "paragraph",
                "text": "If you provide your own Gemini/Google AI key, it is stored in your browser's local storage. The key is sent to our API only as part of the generation requests you start; it is not persisted in our database. You can clear it at any time from Settings."
            },
            {"type": "heading", "text": "Data Sharing"},
            {
                "type": "paragraph",
                "text": "We do not sell personal data. We may use trusted infrastructure providers to run the service, store data, and process requests on our behalf."
            },
            {"type": "heading", "text": "Data Retention and Deletion"},
            {
                "type": "paragraph",
                "text": "We retain account and billing records for as long as required to provide the service or comply with legal obligations. You can clear your local gallery from Settings and remove your API key at any time. To request deletion of your account, contact us using the address below."
            },
            {"type": "heading", "text": "Security"},
            {
                "type": "paragraph",
                "text": "We use reasonable administrative and technical measures to protect your information. No method of transmission or storage is completely secure."
            },
            {"type": "heading", "text": "Contact"},
            {
                "type": "paragraph",
                "text": "For privacy questions, contact: varadarj277@gmail.com"
            }
        ]
    }
}


def _build_legal_consent_snapshot(version: str, documents: Optional[List[str]] = None) -> Dict[str, Any]:
    normalized_documents = [doc.strip() for doc in (documents or []) if doc and doc.strip()]
    document_snapshots = {}
    selected_documents = normalized_documents or ["/terms", "/privacy"]
    for document_path in selected_documents:
        if document_path == "/terms":
            document_snapshots[document_path] = LEGAL_CONSENT_DOCUMENT_SNAPSHOT["terms"]
        elif document_path == "/privacy":
            document_snapshots[document_path] = LEGAL_CONSENT_DOCUMENT_SNAPSHOT["privacy"]

    for document_path, document_snapshot in list(document_snapshots.items()):
        rendered_lines: List[str] = [document_snapshot.get("title", ""), f"Effective date: {document_snapshot.get('effectiveDate', '')}"]
        for section in document_snapshot.get("sections", []):
            section_type = section.get("type")
            if section_type == "heading":
                rendered_lines.append(section.get("text", ""))
            elif section_type == "paragraph":
                rendered_lines.append(section.get("text", ""))
            elif section_type == "bullets":
                rendered_lines.extend([f"- {item}" for item in section.get("items", [])])
        document_snapshots[document_path] = {
            **document_snapshot,
            "fullText": "\n".join(line for line in rendered_lines if line),
        }

    snapshot = {
        "version": version,
        "documents": normalized_documents,
        "termsPath": "/terms",
        "privacyPath": "/privacy",
        "termsEffectiveDate": LEGAL_CONSENT_TERMS_EFFECTIVE_DATE,
        "privacyEffectiveDate": LEGAL_CONSENT_PRIVACY_EFFECTIVE_DATE,
        "documentSnapshots": document_snapshots,
    }
    fingerprint = json.dumps(snapshot, sort_keys=True, separators=(",", ":"))
    snapshot["snapshotHash"] = hashlib.sha256(fingerprint.encode("utf-8")).hexdigest()
    return snapshot

@app.post("/api/user/create")
async def create_user(user_data: UserCreate, current_user: dict = Depends(get_current_user)):
    """Create or get user profile"""
    try:
        user_id = current_user['uid']

        # Check if user already exists
        existing_user = DatabaseService.get_user(user_id)
        if existing_user:
            return {"success": True, "user": existing_user}

        # Create new user
        user = DatabaseService.create_user(user_id, {
            'name': user_data.name,
            'email': user_data.email,
            'picture': user_data.picture
        })

        return {"success": True, "user": user}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/user/profile")
async def get_user_profile(current_user: dict = Depends(get_current_user)):
    """Get user profile"""
    try:
        user_id = current_user['uid']
        user = DatabaseService.get_user(user_id)

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        return {"success": True, "user": user}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/user/update-name")
async def update_user_name(name_data: UpdateNameData, current_user: dict = Depends(get_current_user)):
    """Update user's name"""
    try:
        user_id = current_user['uid']
        success = DatabaseService.update_user_name(user_id, name_data.name)

        if not success:
            raise HTTPException(status_code=500, detail="Failed to update name")

        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/legal/consent")
async def record_legal_consent(
    payload: LegalConsentRequest,
    request: Request,
    current_user: dict = Depends(get_current_user)
):
    """Record legal consent for an authenticated user."""
    try:
        result = DatabaseService.record_legal_consent(
            user_id=current_user["uid"],
            version=payload.version,
            documents=payload.documents or [],
            policy_snapshot=_build_legal_consent_snapshot(payload.version, payload.documents),
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
            path=str(request.url.path)
        )
        return {"success": True, "consent": result.get("consent"), "deduplicated": result.get("deduplicated", False)}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/legal/consent")
async def get_legal_consent(current_user: dict = Depends(get_current_user)):
    """Get the most recent legal consent for the current user."""
    try:
        consent = DatabaseService.get_latest_legal_consent(current_user["uid"])
        return {"success": True, "consent": consent}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/images/save")
async def save_image(image_data: ImageData, current_user: dict = Depends(get_current_user)):
    """Save image to Firestore"""
    try:
        user_id = current_user['uid']

        # Prepare image data for Firebase
        image_doc = {
            'template': image_data.template,
            'aspectRatio': image_data.aspectRatio,
            'quality': image_data.quality,
            'model': image_data.model,
            'isFavorite': False,
            'originalImageName': image_data.originalImageName
        }

        # Save to Firebase
        saved_image = DatabaseService.save_image(user_id, image_doc)

        return {"success": True, "image": saved_image}
    except Exception as e:
        print(f"Error saving image: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/images")
async def get_user_images(current_user: dict = Depends(get_current_user)):
    """Get all user images from Firebase"""
    try:
        user_id = current_user['uid']
        images = DatabaseService.get_user_images(user_id)
        return {"success": True, "images": images}
    except Exception as e:
        print(f"Error getting user images: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/images/{image_id}/favorite")
async def update_image_favorite(image_id: str, is_favorite: bool, current_user: dict = Depends(get_current_user)):
    """Update image favorite status"""
    try:
        success = DatabaseService.update_image_favorite(image_id, is_favorite, current_user['uid'])
        if success:
            return {"success": True, "message": "Favorite status updated"}
        else:
            raise HTTPException(status_code=500, detail="Failed to update favorite status")
    except Exception as e:
        print(f"Error updating image favorite: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/images/{image_id}")
async def delete_image(image_id: str, current_user: dict = Depends(get_current_user)):
    """Delete image from Firebase"""
    try:
        success = DatabaseService.delete_image(image_id, current_user['uid'])
        if success:
            return {"success": True, "message": "Image deleted"}
        else:
            raise HTTPException(status_code=500, detail="Failed to delete image")
    except Exception as e:
        print(f"Error deleting image: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/generations/save")
async def save_generation(generation_data: GenerationData, current_user: dict = Depends(get_current_user)):
    """Save generation record to Firebase"""
    try:
        user_id = current_user['uid']
        saved_generation = DatabaseService.save_generation(user_id, generation_data.dict())
        return {"success": True, "generation": saved_generation}
    except Exception as e:
        print(f"Error saving generation: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/generations")
async def get_user_generations(current_user: dict = Depends(get_current_user)):
    """Get all user generations from Firebase"""
    try:
        user_id = current_user['uid']
        generations = DatabaseService.get_user_generations(user_id)
        return {"success": True, "generations": generations}
    except Exception as e:
        print(f"Error getting user generations: {e}")
        raise HTTPException(status_code=500, detail=str(e))



if os.getenv("ENVIRONMENT") == "development":
    # Debug endpoint to test the Postgres connection
    @app.get("/debug/database")
    async def debug_database(current_user: dict = Depends(get_current_user)):
        """Debug Postgres connection and user data"""
        try:
            user_id = current_user['uid']
            user = DatabaseService.get_user(user_id)
            database_status = "Connected" if DatabaseService._database_url() else "Mock/Disconnected"

            return {
                "success": True,
                "database_status": database_status,
                "user_id": user_id,
                "user_data": user,
                "current_count": user.get('imagesGenerated', 0) if user else None,
                "last_reset": user.get('lastResetDate', '') if user else None
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "database_status": "Error"
            }

    # Test endpoint to manually update generation count
    @app.post("/debug/update-count")
    async def debug_update_count(current_user: dict = Depends(get_current_user)):
        """Manually update generation count for testing"""
        try:
            user_id = current_user['uid']
            result = DatabaseService.update_user_generation_count(user_id)
            return {
                "success": True,
                "user_id": user_id,
                "updated_user": result
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }



if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
