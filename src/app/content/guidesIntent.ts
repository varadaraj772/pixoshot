import type { Guide } from './guides';

const UPDATED = '2026-12-10';

export const INTENT_GUIDES: Guide[] = [
  {
    slug: 'best-ai-product-photo-generator',
    topic: 'Basics',
    title: 'Best AI Product Photo Generator: How to Choose (2026)',
    description:
      'How to choose an AI product photo generator: output sizes, marketplace compliance, product fidelity, pricing model and privacy. A checklist plus a free open-source option.',
    heading: 'How to choose an AI product photo generator',
    answer:
      'The best AI product photo generator keeps your real product unchanged, outputs the exact sizes each marketplace needs, shows cost before you generate, and fits your budget and privacy needs. Check those five things before committing. Pixoshot is a free, open-source option where you bring your own model key and pay per image.',
    sections: [
      {
        heading: 'Five things to compare',
        table: {
          headers: ['Question', 'Why it matters'],
          rows: [
            ['Does it keep the product exact?', 'Shape, label and logo changes cause returns and marketplace rejections.'],
            ['Does it output marketplace sizes?', 'Exact 2000x2000 or 4:5 crops save manual resizing for every listing.'],
            ['Is pricing clear?', 'Subscriptions, credits and pay-per-image models cost very different amounts at your volume.'],
            ['Where do your images go?', 'Some tools store uploads. Local-first tools keep them in your browser.'],
            ['Can you check the result?', 'Automated checks for white background, fill and size catch mistakes before upload.'],
          ],
        },
      },
      {
        heading: 'Where Pixoshot fits',
        bullets: [
          'Free and open source (MIT). You pay the model provider directly, a few cents per image.',
          'Marketplace presets for Amazon, Shopify, eBay, Walmart and Etsy, plus social sizes.',
          'One-click listing pack: main, lifestyle, infographic and hero from one photo.',
          'Runs on Nano Banana 3, Nano Banana Pro, FLUX.2 Pro or GPT Image 2.6 with your own key.',
          'Images stay in your browser. Nothing is stored on a server.',
        ],
        paragraphs: [
          'The trade-off is that you set up your own API key, and you review each result yourself. Hosted tools with accounts may be simpler if you never want to touch a key.',
        ],
      },
      {
        heading: 'Test with your own product first',
        paragraphs: [
          'Run the same phone photo through every tool you are considering. Compare how well each keeps the label and shape, how clean the white background is, and what each image really costs. Pixoshot’s free checkers can score any result against marketplace rules.',
        ],
      },
    ],
    faqs: [
      { q: 'What is the best AI product photo generator?', a: 'It depends on your priorities. Look for exact product fidelity, marketplace-sized outputs, transparent pricing and privacy. Test on your own photos.' },
      { q: 'Is there a free AI product photo generator?', a: 'Pixoshot is free and open source. You only pay the model provider for the images you generate.' },
      { q: 'Can AI product photos be used on Amazon?', a: 'Yes, if the main image shows your real product on pure white and meets size rules. Review each image before publishing.' },
    ],
    cta: { label: 'Try the free studio', href: '/generate' },
    related: ['free-ai-product-photo-generator', 'ai-product-photography-vs-studio-photoshoot', 'ai-image-api-keys-explained'],
    updated: UPDATED,
  },
  {
    slug: 'free-ai-product-photo-generator',
    topic: 'Basics',
    title: 'Free AI Product Photo Generator (No Account, Open Source)',
    description:
      'A free AI product photo generator with no account: bring your own API key, make Amazon, Shopify, eBay, Walmart, Etsy and social images from one phone photo.',
    heading: 'Free AI product photo generator',
    answer:
      'Pixoshot is a free, open-source AI product photo generator with no account and no subscription. Upload a phone photo, pick a marketplace or social preset, and generate exact-size images. You use your own Gemini, OpenAI or Black Forest Labs key, so the only cost is the few cents each image costs at the provider.',
    steps: [
      { name: 'Get an API key', text: 'Create a Gemini key in Google AI Studio, or an OpenAI or Black Forest Labs key. See the API key guides.' },
      { name: 'Add the key in Settings', text: 'Paste it once. It is encrypted in an httpOnly cookie and never stored in a database.' },
      { name: 'Upload a product photo', text: 'Drop a plain phone photo into the studio.' },
      { name: 'Create the listing pack', text: 'Pick Marketplace listing or Social and ads and generate. Review the cost estimate first.' },
      { name: 'Export', text: 'Download single images or a ZIP grouped by product.' },
    ],
    sections: [
      {
        heading: 'What free means here',
        bullets: [
          'The software is free under the MIT license.',
          'There are no accounts, credits or watermarks.',
          'Model providers charge per image on your own key. The app shows an estimate before you generate.',
        ],
      },
      {
        heading: 'What you get',
        paragraphs: [
          'Amazon Main (2000x2000, white), lifestyle scenes, infographics, Shopify, eBay, Walmart and Etsy sizes, plus Instagram, Story, Pinterest and web banner formats. The free checkers test any image against each platform’s size and file rules.',
        ],
      },
    ],
    faqs: [
      { q: 'Is Pixoshot really free?', a: 'The app is free and open source. You pay only the model provider, per image, with your own key.' },
      { q: 'Do I need an account?', a: 'No. There are no accounts. Your gallery is stored in your browser.' },
      { q: 'How much does one image cost?', a: 'A few cents at 1K to 2K on Nano Banana 3, with higher resolutions costing more. Confirm current pricing with the provider.' },
    ],
    cta: { label: 'Open the studio', href: '/generate' },
    related: ['best-ai-product-photo-generator', 'get-nano-banana-3-api-key', 'nano-banana-3-pricing'],
    updated: UPDATED,
  },
  {
    slug: 'ai-product-photography-vs-studio-photoshoot',
    topic: 'Basics',
    title: 'AI Product Photography vs a Studio Photoshoot: Cost and Quality',
    description:
      'When AI product photography beats a studio shoot and when it does not: cost per image, speed, accuracy, and a simple way to decide for your catalog.',
    heading: 'AI product photography vs a studio photoshoot',
    answer:
      'AI product photography is faster and usually far cheaper per image, especially for large catalogs and variations, while a studio shoot is better for hero campaigns, complex products and anything needing guaranteed accuracy. Many sellers combine them: a real photo of the product, then AI for backgrounds, sizes and lifestyle scenes.',
    sections: [
      {
        heading: 'Side by side',
        table: {
          headers: ['', 'AI from a phone photo', 'Studio shoot'],
          rows: [
            ['Cost per image', 'Cents per image at the model provider', 'Typically priced per product or per image by the studio'],
            ['Turnaround', 'Minutes', 'Days to weeks'],
            ['Variations', 'Many scenes and sizes from one photo', 'Each setup needs more shooting'],
            ['Accuracy', 'Needs review for labels, text and small details', 'The product is photographed as it is'],
            ['Best for', 'Catalogs, marketplaces, social, testing ideas', 'Campaigns, premium hero images, tricky materials'],
          ],
        },
        paragraphs: ['Studio prices vary widely by region and category, so get quotes rather than relying on averages.'],
      },
      {
        heading: 'A practical hybrid',
        bullets: [
          'Shoot a clear, well-lit phone photo of the real product.',
          'Use AI for the white-background main image and marketplace sizes.',
          'Use AI scenes for lifestyle and social, and review every image against the real product.',
          'Book a studio only for the few hero images that justify it.',
        ],
      },
    ],
    faqs: [
      { q: 'Is AI product photography cheaper than a photographer?', a: 'Per image, usually yes by a large margin. The trade-off is that you review outputs yourself for accuracy.' },
      { q: 'Can AI replace product photographers?', a: 'For many catalog and marketplace images it can. Complex products and brand campaigns still benefit from a real shoot.' },
      { q: 'Will marketplaces accept AI-generated product photos?', a: 'Generally yes if the image accurately shows the product and meets the platform rules. Never misrepresent the product.' },
    ],
    cta: { label: 'Try it on one product', href: '/generate' },
    related: ['best-ai-product-photo-generator', 'white-background-product-photo'],
    updated: UPDATED,
  },
  {
    slug: 'how-to-take-product-photos-with-your-phone',
    topic: 'Basics',
    title: 'How to Take Product Photos With Your Phone (Then Improve Them With AI)',
    description:
      'Take clean product photos with a phone: light, background, angles and cleanup. Then turn them into white-background, lifestyle and marketplace-ready images.',
    heading: 'How to take product photos with your phone',
    answer:
      'Place the product near a window with soft daylight, on a plain surface, and shoot straight on with the phone held steady and the lens cleaned. Fill the frame, take several angles, and avoid heavy filters. Then use an AI studio to replace the background and export exact marketplace sizes.',
    steps: [
      { name: 'Use soft light', text: 'Set the product next to a window. Avoid direct sun and mixed lamp colours.' },
      { name: 'Use a plain surface', text: 'A sheet of white paper or a table works. The AI will replace the background later.' },
      { name: 'Clean and steady', text: 'Wipe the product and the lens. Rest the phone on something or use a small tripod.' },
      { name: 'Shoot several angles', text: 'Front, back, sides and one detail. Fill most of the frame and keep the product sharp.' },
      { name: 'Upload to the studio', text: 'Drop the best photo into Pixoshot and create the listing pack.' },
    ],
    sections: [
      {
        heading: 'Mistakes to avoid',
        bullets: [
          'Harsh shadows from a flash or overhead light.',
          'Tilted angles that distort the shape of the product.',
          'Cropping off edges, which makes the AI guess.',
          'Heavy filters or colour changes, which misrepresent the product.',
        ],
      },
    ],
    faqs: [
      { q: 'Can I use a phone for Amazon product photos?', a: 'Yes. A sharp, well-lit phone photo is enough input. Convert it to a pure white 2000x2000 main image.' },
      { q: 'How many photos do I need per product?', a: 'One clear photo is enough to start. Extra angles help you make a fuller listing.' },
    ],
    cta: { label: 'Turn a phone photo into a listing pack', href: '/generate' },
    related: ['white-background-product-photo', 'free-ai-product-photo-generator'],
    updated: UPDATED,
  },
];
