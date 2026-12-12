import type { Guide } from './guides';

const UPDATED = '2026-12-12';

export const COMPLIANCE_GUIDES: Guide[] = [
  {
    slug: 'ai-image-disclosure',
    topic: 'Basics',
    title: 'AI Image Disclosure for Marketplaces: Metadata, Labels and Product Fidelity',
    description:
      'What Google Merchant Center, Amazon and the EU AI Act require for AI-generated product images, how Pixoshot embeds IPTC DigitalSourceType metadata, and what a fidelity score does and does not prove.',
    heading: 'AI image disclosure for marketplaces',
    answer:
      'Google Merchant Center requires generative-AI product images to keep IPTC DigitalSourceType metadata, Amazon uses the contains-synthetic-performer keyword for photorealistic AI people, and the EU AI Act transparency rules apply from 2 August 2026. Pixoshot embeds DigitalSourceType in every raster export and shows an approximate product-fidelity score against the source photo.',
    sections: [
      {
        heading: 'What Google Merchant Center requires',
        bullets: [
          'Keep an IPTC DigitalSourceType value in every AI-generated image, for example trainedAlgorithmicMedia or compositeSynthetic.',
          'Do not strip embedded metadata when you resize, optimize or upload the file.',
          'Use structured_title and structured_description when the title or description is AI-generated.',
          'The rule applies to image_link, additional_image_link and lifestyle_image_link.',
        ],
        paragraphs: [
          'Pixoshot writes the metadata into the file itself, not only into a sidecar or the ZIP manifest. That means the file still carries it after a download, re-upload or marketplace ingestion, as long as another tool does not strip it.',
        ],
      },
      {
        heading: 'Amazon and synthetic people',
        paragraphs: [
          'In July 2026 Amazon asked sellers to tag images, videos and A+ content that show a fully synthetic photorealistic person with the contains-synthetic-performer keyword. Retouched photos of real people, illustrations and images with no people are outside that specific tag.',
          'Pixoshot exposes the keyword as image metadata rather than baking it into every file, because most product scenes contain no person at all.',
        ],
      },
      {
        heading: 'EU AI Act transparency',
        paragraphs: [
          'Article 50 transparency obligations apply from 2 August 2026. How far they reach into product advertising is still debated, but the safe pattern is the same as Google and Amazon: keep machine-readable provenance in the file and disclose synthetic people where required. Check the current guidance for the countries you sell in.',
        ],
      },
      {
        heading: 'What Pixoshot does on export',
        bullets: [
          'Adds an XMP packet with Iptc4xmpExt:DigitalSourceType to JPEG, PNG and WebP exports.',
          'Uses trainedAlgorithmicMedia by default; compositeSynthetic and algorithmicMedia are available for edited or purely algorithmic outputs.',
          'Adds contains-synthetic-performer to the keywords when an image is marked as containing a synthetic person.',
          'Keeps the image bytes unchanged otherwise: metadata is inserted without re-encoding the picture.',
          'Writes a reminder into the ZIP README so a bulk upload does not lose the tag.',
        ],
      },
      {
        heading: 'What the fidelity score means',
        paragraphs: [
          'The fidelity check compares the product in your source photo with the product in the result. It estimates the background from the border, isolates the product, then compares the silhouette, average product colour and proportions.',
          'It is an approximate warning signal, not a segmentation model or a legal compliance proof. Fine labels, logos, engravings and transparent materials still need a human check. If the product cannot be isolated confidently, Pixoshot shows no score instead of a misleading one.',
        ],
      },
      {
        heading: 'Export checklist',
        bullets: [
          'Keep the metadata in the file when you optimize it. Do not run a tool that strips XMP.',
          'Set the provenance type to compositeSynthetic when the image combines a real photo with generated elements.',
          'Add the synthetic-performer keyword only when a photorealistic AI person appears.',
          'Review the fidelity score and the image at thumbnail size before publishing.',
          'Confirm the current marketplace rules in the seller dashboard before a large upload.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Does Pixoshot add AI labels automatically?',
        a: 'Yes. Every raster download and ZIP contains IPTC DigitalSourceType metadata, and the ZIP README repeats the requirement. You still control the provenance type and the synthetic-performer keyword.',
      },
      {
        q: 'Will marketplaces keep the metadata?',
        a: 'Google requires it and asks merchants not to strip it. Some pipelines and third-party optimizers remove metadata, so check the file that actually reaches the marketplace.',
      },
      {
        q: 'Is a high fidelity score a guarantee the product is accurate?',
        a: 'No. It compares silhouette, average colour and proportions. Labels, logos, text and reflective materials need a human review.',
      },
      {
        q: 'Where do the rules come from?',
        a: 'Google Merchant Center help pages, Amazon seller guidance and the EU AI Act. The Sources section links the primary documents; confirm current rules in your seller dashboard.',
      },
    ],
    cta: { label: 'Generate a compliant image', href: '/generate' },
    related: ['amazon-main-image-requirements', 'model-capabilities'],
    sources: [
      { label: 'Google Merchant Center: AI-generated content', url: 'https://support.google.com/merchants/answer/14743464' },
      { label: 'Google Merchant Center: image_link and AI metadata', url: 'https://support.google.com/merchants/answer/6324350' },
      { label: 'IPTC Digital Source Type vocabulary', url: 'https://cv.iptc.org/newscodes/digitalsourcetype/' },
      { label: 'EU AI Act (Regulation 2024/1689)', url: 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj' },
      { label: 'Shopify: media generation', url: 'https://help.shopify.com/en/manual/ai-powered-tools/media-generation' },
      { label: 'Amazon: product photo guidance', url: 'https://sell.amazon.com/blog/product-photos' },
      { label: '2026 product photography trends (synthetic-performer tag)', url: 'https://zproductai.com/guides/ecommerce-product-photography-trends-2026' },
    ],
    updated: UPDATED,
  },
];
