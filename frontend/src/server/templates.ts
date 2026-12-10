export interface Template {
  id: string;
  name: string;
  description: string;
  icon: string;
  prompt: string;
  color: string;
}

export const TEMPLATES: Template[] = [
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
];

const NAMED_COLORS: Record<string, [number, number, number]> = {
  "white": [
    255,
    255,
    255
  ],
  "black": [
    0,
    0,
    0
  ],
  "gray": [
    128,
    128,
    128
  ],
  "red": [
    255,
    0,
    0
  ],
  "green": [
    0,
    128,
    0
  ],
  "blue": [
    0,
    0,
    255
  ],
  "yellow": [
    255,
    255,
    0
  ],
  "orange": [
    255,
    165,
    0
  ],
  "purple": [
    128,
    0,
    128
  ],
  "pink": [
    255,
    192,
    203
  ],
  "brown": [
    165,
    42,
    42
  ],
  "cyan": [
    0,
    255,
    255
  ],
  "magenta": [
    255,
    0,
    255
  ],
  "lime": [
    0,
    255,
    0
  ],
  "olive": [
    128,
    128,
    0
  ],
  "teal": [
    0,
    128,
    128
  ],
  "navy": [
    0,
    0,
    128
  ],
  "maroon": [
    128,
    0,
    0
  ],
  "silver": [
    192,
    192,
    192
  ],
  "gold": [
    255,
    215,
    0
  ],
  "beige": [
    245,
    245,
    220
  ],
  "ivory": [
    255,
    255,
    240
  ],
  "khaki": [
    240,
    230,
    140
  ],
  "plum": [
    221,
    160,
    221
  ],
  "lavender": [
    230,
    230,
    250
  ],
  "coral": [
    255,
    127,
    80
  ],
  "salmon": [
    250,
    128,
    114
  ],
  "crimson": [
    220,
    20,
    60
  ],
  "turquoise": [
    64,
    224,
    208
  ],
  "violet": [
    238,
    130,
    238
  ],
  "indigo": [
    75,
    0,
    130
  ],
  "apricot": [
    251,
    206,
    177
  ],
  "mustard": [
    255,
    219,
    88
  ],
  "terracotta": [
    226,
    114,
    91
  ],
  "bronze": [
    205,
    127,
    50
  ],
  "copper": [
    184,
    115,
    51
  ],
  "peach": [
    255,
    218,
    185
  ],
  "mint": [
    152,
    255,
    152
  ],
  "sage": [
    188,
    184,
    138
  ],
  "emerald": [
    80,
    200,
    120
  ],
  "sky blue": [
    135,
    206,
    235
  ],
  "charcoal": [
    54,
    69,
    79
  ]
};

/** Map a hex color to the nearest human-readable color name for prompts. */
export function getColorName(input: string): string {
  const value = input.trim().toLowerCase();
  if (value === 'white' || value === 'black') return value;
  if (!value.startsWith('#')) return value;

  const hex = value.replace(/^#+/, '');
  let rgb: [number, number, number];
  if (/^[0-9a-f]{3}$/.test(hex)) {
    rgb = [0, 1, 2].map((i) => parseInt(hex.charAt(i).repeat(2), 16)) as [number, number, number];
  } else if (/^[0-9a-f]{6}$/.test(hex)) {
    rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  } else {
    return value;
  }

  let best = value;
  let bestDist = Infinity;
  for (const [name, [r, g, b]] of Object.entries(NAMED_COLORS)) {
    const dist = (rgb[0] - r) ** 2 + (rgb[1] - g) ** 2 + (rgb[2] - b) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = name;
    }
  }
  return best;
}
