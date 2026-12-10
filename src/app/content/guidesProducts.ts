import type { Guide } from './guides';

const UPDATED = '2026-12-10';

interface ProductGuideInput {
  slug: string;
  noun: string;
  article: string;
  hardPart: string;
  tips: string[];
  prompt: string;
  marketplace: string;
  pitfalls: string[];
  faq: { q: string; a: string };
}

const make = (input: ProductGuideInput): Guide => ({
  slug: input.slug,
  topic: 'By product',
  title: `AI Product Photography for ${input.noun}: Prompts and Tips`,
  description: `How to photograph ${input.noun.toLowerCase()} with AI: what is hard, lighting and angle tips, a copy-and-paste prompt, and marketplace-ready sizes for Amazon, Shopify and Etsy.`,
  heading: `AI product photography for ${input.noun.toLowerCase()}`,
  answer: `${input.article} ${input.hardPart} Start from one clear phone photo, tell the model to keep the product unchanged, and describe the surface and light. Pixoshot turns that photo into a marketplace-ready set in one click.`,
  sections: [
    { heading: 'What to get right', bullets: input.tips },
    {
      heading: 'A prompt to start from',
      paragraphs: [input.prompt],
    },
    { heading: 'Marketplace notes', paragraphs: [input.marketplace] },
    { heading: 'Mistakes to avoid', bullets: input.pitfalls },
  ],
  faqs: [
    input.faq,
    { q: 'Do I need a professional camera?', a: 'No. A sharp, well-lit phone photo taken straight on is enough. The model changes the scene and keeps the product.' },
  ],
  cta: { label: 'Create product photos', href: '/generate' },
  related: ['nano-banana-3-prompts-product-photography', 'white-background-product-photo'],
  updated: UPDATED,
});

export const PRODUCT_GUIDES: Guide[] = [
  make({
    slug: 'ai-product-photography-jewelry',
    noun: 'Jewelry',
    article: 'Jewelry is small, reflective and detailed.',
    hardPart: 'The hard part is keeping fine detail and controlling reflections so metal and stones look real.',
    tips: [
      'Photograph close up on a plain surface so stones and engraving are sharp.',
      'Ask for soft, diffused light to avoid blown-out highlights on metal.',
      'Keep a second shot at an angle so the model can show depth and sparkle.',
      'Upscale to 4K for macro detail and zoom.',
      'Use a neutral or dark velvet surface for gold and silver pieces.',
    ],
    prompt:
      'Use the provided jewelry photo. Keep the piece exactly as it is: metal, stones, engraving and proportions. Place it on dark grey velvet with soft diffused overhead light, a subtle reflection and shallow depth of field.',
    marketplace:
      'For Amazon, Walmart and eBay, use a pure white main image with the piece filling about 85% of the frame. For Etsy and Instagram, a warm lifestyle or velvet scene usually performs better.',
    pitfalls: ['Changing stone colours or counts.', 'Hard glare that hides detail.', 'Props that look larger than the piece.'],
    faq: { q: 'Can AI keep gemstone detail accurate?', a: 'It can, if you give a sharp close-up and state that stones and engraving must not change. Always compare the result with the original before listing.' },
  }),
  make({
    slug: 'ai-product-photography-skincare',
    noun: 'Skincare and Cosmetics',
    article: 'Skincare and cosmetics are glossy bottles and tubes with small label text.',
    hardPart: 'The hard part is keeping label text and logos exact while the scene changes.',
    tips: [
      'Photograph the label straight on and in focus; label text is what the model most often distorts.',
      'Ask for water droplets, botanicals or soft stone surfaces that match the product story.',
      'Keep scenes clean and bright; cosmetics buyers expect a fresh look.',
      'Check every label closely after generation, especially small ingredient text.',
      'Use an infographic image for key claims rather than baking text into the scene.',
    ],
    prompt:
      'Use the provided product photo. Keep the bottle, label text and logo exactly the same. Place it on a pale stone slab with soft window light, a few fresh green leaves and fine water droplets, clean and bright.',
    marketplace:
      'Amazon and Walmart need a pure white main image. Use lifestyle and infographic images for claims and ingredients; follow each marketplace’s rules on health and cosmetic claims.',
    pitfalls: ['Misspelled or warped label text.', 'Over-styled scenes that hide the product.', 'Making claims the product cannot support.'],
    faq: { q: 'Will AI misspell my label?', a: 'It can on small text. Use a sharp straight-on photo, say the label must not change, and verify the result. For marketing text, add it in the infographic layer instead.' },
  }),
  make({
    slug: 'ai-product-photography-apparel',
    noun: 'Clothing and Apparel',
    article: 'Clothing is soft, wrinkles easily and changes shape on a body.',
    hardPart: 'The hard part is showing fabric, fit and colour accurately without a model or mannequin.',
    tips: [
      'Lay the garment flat on a plain floor or hang it, and smooth the wrinkles first.',
      'Use a flat lay or ghost-mannequin style prompt for a clean catalog look.',
      'Keep colour accurate; state the exact colour or hex value in the prompt.',
      'Show close-ups of fabric and stitching as extra images.',
      'Be honest about fit; AI scenes should not suggest a different cut.',
    ],
    prompt:
      'Use the provided garment photo. Keep the garment exactly as it is: cut, fabric, colour, stitching and print. Overhead flat lay on a light wooden floor with soft even light and a small folded accessory at the edge.',
    marketplace:
      'Amazon apparel main images usually need a white background and the garment alone. Use lifestyle scenes for Shopify and Instagram, and the 4:5 feed size for social.',
    pitfalls: ['Colour shifts from the original.', 'Invented patterns or logos.', 'Showing a different fit than the real garment.'],
    faq: { q: 'Can AI replace a model for clothing photos?', a: 'For flat lays and ghost-mannequin style, yes. On-model fit and movement still need real photos to be accurate.' },
  }),
  make({
    slug: 'ai-product-photography-shoes',
    noun: 'Shoes and Sneakers',
    article: 'Shoes have complex shapes, textures and branding.',
    hardPart: 'The hard part is keeping the exact silhouette, stitching and logo placement.',
    tips: [
      'Photograph the shoe from the side at a three-quarter angle on a plain floor.',
      'Include a clean pair shot as a reference image for consistency.',
      'Ask for a subtle contact shadow so the shoe feels grounded.',
      'Use a dark reflective or concrete surface for sneakers, light wood for leather.',
      'Check sole, laces and logos after generation.',
    ],
    prompt:
      'Use the provided shoe photo. Keep the shoe exactly as it is: silhouette, laces, stitching, sole and logo. Place it on a polished concrete floor, three-quarter view, soft side light and a faint reflection.',
    marketplace:
      'For Amazon, Walmart and eBay use a pure white main image with the pair or single shoe filling about 85% of the frame. Use scene images for Shopify and social.',
    pitfalls: ['Altered logo placement.', 'Lace or sole details changing.', 'Floating shoes without a shadow.'],
    faq: { q: 'Should I upload one shoe or a pair?', a: 'Upload what you want shown. A clear pair photo as reference helps the model keep both shoes consistent.' },
  }),
  make({
    slug: 'ai-product-photography-electronics',
    noun: 'Electronics and Gadgets',
    article: 'Electronics have glossy surfaces, ports, buttons and printed text.',
    hardPart: 'The hard part is preserving exact ports, buttons and small printed markings.',
    tips: [
      'Photograph the front and a port side so the model sees every interface.',
      'Dark reflective surfaces and glass shelves suit tech products.',
      'Use rim light to define edges on black devices.',
      'Check ports, buttons and printed text after generation.',
      'Use the 8K upscale only for images you will zoom or print.',
    ],
    prompt:
      'Use the provided product photo. Keep the device exactly as it is: shape, ports, buttons, screen and markings. Place it on a black reflective surface with one strong rim light and a faint reflection below.',
    marketplace:
      'Amazon and Walmart need a pure white main image. Use dark scenes for Shopify heroes and a vertical 9:16 image for Stories.',
    pitfalls: ['Changed port layout.', 'Invented screen content.', 'Fingerprint-like smudges added by the model.'],
    faq: { q: 'Can AI show a screen turned on?', a: 'It can, but the content is invented. If the screen content matters, replace it with your real screenshot afterwards.' },
  }),
  make({
    slug: 'ai-product-photography-furniture',
    noun: 'Furniture and Home Decor',
    article: 'Furniture is large and is bought on how it looks in a room.',
    hardPart: 'The hard part is realistic scale, perspective and room context.',
    tips: [
      'Photograph the piece straight on with the whole item in frame.',
      'Describe the room style and scale, such as a living room with a 2.4 m sofa.',
      'Keep proportions: say the piece must not change size or shape.',
      'Use a wide 16:9 or 21:9 ratio for banners and hero scenes.',
      'Add a plain white version for marketplaces.',
    ],
    prompt:
      'Use the provided furniture photo. Keep the piece exactly as it is: shape, proportions, material and colour. Place it in a bright Scandinavian living room with a light wooden floor, a rug and large window light.',
    marketplace:
      'Amazon and Walmart need a white main image. Room scenes work well as lifestyle images and Pinterest pins at 1000 x 1500.',
    pitfalls: ['Wrong scale against other objects.', 'Changed legs or hardware.', 'Cluttered rooms hiding the piece.'],
    faq: { q: 'Will AI get furniture scale right?', a: 'Mostly, if you describe the room and nearby objects. Always check proportions against the real dimensions before publishing.' },
  }),
];
