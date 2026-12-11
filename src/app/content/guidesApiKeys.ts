import type { Guide } from './guides';

const UPDATED = '2026-12-10';
const CONFIRM =
  'Provider dashboards, pricing and access rules change often. Use the steps as a guide and confirm the details in the provider’s own console and docs.';
const SAFETY =
  'In Pixoshot your key is sent once to the server, encrypted into an httpOnly cookie, and never shown to page scripts or stored in a database. Create a key just for Pixoshot so you can revoke it any time without affecting anything else.';

export const API_KEY_GUIDES: Guide[] = [
  {
    slug: 'ai-image-api-keys-explained',
    topic: 'API keys',
    title: 'AI Image API Keys Explained: Gemini, OpenAI and FLUX (2026)',
    description:
      'What an AI image API key is, which provider to pick (Gemini, OpenAI or Black Forest Labs), what it costs, and how to keep it safe. Step-by-step guides linked.',
    heading: 'AI image API keys explained',
    answer:
      'An API key is a secret code that lets an app call an AI model on your account, so you pay the provider directly per image instead of a subscription. Pixoshot supports three: a Google Gemini key for Nano Banana 3 and Nano Banana Pro, an OpenAI key for the GPT Image 2.6 and 2.5 models, and a Black Forest Labs key for FLUX.2 Pro.',
    sections: [
      {
        heading: 'Which key do you need?',
        table: {
          headers: ['Provider', 'Models in Pixoshot', 'Where to get the key', 'Billing'],
          rows: [
            ['Google Gemini', 'Nano Banana 3, Nano Banana Pro, Nano Banana 2', 'aistudio.google.com/apikey', 'Paid Google Cloud project (no free tier for image models), pay per image'],
            ['OpenAI', 'GPT Image 2.6 and 2.5 (Sunburst, Flare)', 'platform.openai.com/api-keys', 'API credit, priced per token'],
            ['Black Forest Labs', 'FLUX.2 Pro', 'dashboard.bfl.ai', 'Credits, priced per megapixel'],
          ],
        },
        paragraphs: ['You only need one key to start. For the newest model and the most product-photo controls, begin with Gemini and Nano Banana 3.', CONFIRM],
      },
      {
        heading: 'A key is not a chat subscription',
        paragraphs: [
          'ChatGPT Plus, Gemini Advanced and similar plans do not include API access. API usage is billed separately, usually a few cents per image, and you only pay for what you generate.',
        ],
      },
      {
        heading: 'Keep your key safe',
        bullets: [
          'Never paste a key into a public repo, chat or screenshot.',
          'Make a separate key for each app so you can revoke one without breaking others.',
          'Set a spending limit or budget alert in the provider console.',
          'Delete the key if you think it leaked, then create a new one.',
        ],
        paragraphs: [SAFETY],
      },
    ],
    faqs: [
      { q: 'What is an AI image API key?', a: 'A secret string that identifies your account when an app calls a model. The provider bills your account for each image generated.' },
      { q: 'Is the API free?', a: 'Pixoshot is free and open source, but the model providers charge per image. Some offer free trial credit or a limited free tier; check each console.' },
      { q: 'Can I use more than one provider?', a: 'Yes. Save a key for each provider in Settings and pick the model per generation.' },
      { q: 'How does Pixoshot protect my key?', a: 'The key is encrypted into an httpOnly cookie on your own deployment and is never readable by page scripts or stored in a database.' },
    ],
    cta: { label: 'Add your API key', href: '/settings' },
    related: ['get-nano-banana-3-api-key', 'get-openai-api-key-for-image-generation', 'get-flux-2-pro-api-key-bfl', 'nano-banana-3-pricing'],
    sources: [
      { label: 'Google AI Studio API keys', url: 'https://aistudio.google.com/apikey' },
      { label: 'OpenAI API keys', url: 'https://platform.openai.com/api-keys' },
      { label: 'Black Forest Labs docs', url: 'https://docs.bfl.ai' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-nano-banana-3-api-key',
    topic: 'API keys',
    title: 'How to Get a Nano Banana 3 API Key (Gemini API, Step by Step)',
    description:
      'Get a Gemini API key for Nano Banana 3 and Nano Banana Pro: open Google AI Studio, create a key, enable billing, and paste it into Pixoshot. Free, open-source studio.',
    heading: 'How to get a Nano Banana 3 API key',
    answer:
      'Nano Banana 3 runs on the Gemini API, so you need a Gemini API key. Open Google AI Studio at aistudio.google.com/apikey, sign in, choose Create API key, copy it, make sure billing is enabled on the linked Google Cloud project, then paste the key into Pixoshot Settings. Image generation is billed per image.',
    steps: [
      { name: 'Open Google AI Studio', text: 'Go to aistudio.google.com/apikey and sign in with a Google account.' },
      { name: 'Create an API key', text: 'Choose Create API key and select a Google Cloud project, or let AI Studio create one. Copy the key and keep it private.' },
      { name: 'Enable billing', text: 'Google lists Nano Banana 3 as paid tier only, with no free tier for the API. Set up billing on the project in AI Studio or Google Cloud.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose Google Gemini, paste the key and save. Then pick Nano Banana 3 in the studio.' },
    ],
    sections: [
      {
        heading: 'What Nano Banana 3 costs through the API',
        paragraphs: [
          'Google’s pricing page lists Nano Banana 3 at $0.0336 per 1K image, $0.0504 for 2K, $0.113 for 4K and $0.3402 for 8K, with batch pricing at half that. Pixoshot shows an estimate before you generate. Prices can change, so confirm them on the Gemini API pricing page.',
        ],
      },
      {
        heading: 'If you get a model not found or permission error',
        bullets: [
          'Nano Banana 3 is paid tier only. If your project has no billing, requests fail. Add billing, or try another Gemini image model meanwhile.',
          'Check that billing is active on the project that owns the key.',
          'Make sure the Generative Language API is enabled for that project.',
          'Create a fresh key if the old one was restricted to other APIs.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Where do I get a Nano Banana 3 API key?', a: 'From Google AI Studio at aistudio.google.com/apikey. Nano Banana 3 uses the same Gemini API key as other Gemini models.' },
      { q: 'Is the Nano Banana 3 API free?', a: 'No. Google’s pricing page shows no free tier for Nano Banana 3 in the API. It is billed per image on a paid project.' },
      { q: 'Why does it say the model is not found?', a: 'The model id may be mistyped, or the project has no billing, since the free tier does not include it. Check billing and the model name.' },
      { q: 'Do I need a Google Cloud account?', a: 'AI Studio creates and links a Cloud project for you. You manage billing on that project.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'nano-banana-3-pricing', 'nano-banana-3'],
    sources: [
      { label: 'Gemini API key docs', url: 'https://aistudio.google.com/docs/api-key' },
      { label: 'Gemini API pricing', url: 'https://aistudio.google.com/docs/pricing' },
      { label: 'Google AI Studio', url: 'https://aistudio.google.com/apikey' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-openai-api-key-for-image-generation',
    topic: 'API keys',
    title: 'How to Get an OpenAI API Key for Image Generation (GPT Image 2.6 and 2.5, 2026)',
    description:
      'Create an OpenAI API key for GPT Image models: sign in to the API platform, add billing, verify your organization if asked, create a secret key and add it to Pixoshot.',
    heading: 'How to get an OpenAI API key for image generation',
    answer:
      'Sign in to the OpenAI API platform at platform.openai.com, add a payment method and credit, open the API keys page and choose Create new secret key. Copy it right away because it is shown once. OpenAI may also ask you to complete API Organization Verification before using GPT Image models. Pixoshot offers GPT Image 2.6 and 2.5 in Sunburst (best quality) and Flare (fastest) versions, because OpenAI shut down GPT Image 1 on October 23, 2026. Then paste the key into Pixoshot Settings.',
    steps: [
      { name: 'Sign in to the API platform', text: 'Go to platform.openai.com. This is separate from a ChatGPT subscription.' },
      { name: 'Add billing', text: 'Add a payment method and some credit in the billing section.' },
      { name: 'Verify your organization if asked', text: 'OpenAI may ask for API Organization Verification before you can use GPT Image models. If requests are rejected, complete it in the developer console.' },
      { name: 'Create a secret key', text: 'Open API keys, choose Create new secret key, name it Pixoshot and copy it. Copy it before closing the dialog.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose OpenAI, paste the key and save.' },
    ],
    sections: [
      {
        heading: 'Common problems',
        bullets: [
          'ChatGPT Plus does not include API access. You need API billing.',
          'A 403 or access error often means the organization is not verified for image models.',
          'A 429 error usually means no credit or a rate limit. Add credit or wait a minute.',
          'The key is shown only once. If you lose it, delete it and create a new one.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Does ChatGPT Plus include an API key?', a: 'No. The API is billed separately from ChatGPT plans.' },
      { q: 'Why is the image model rejected on my account?', a: 'OpenAI may require API Organization Verification, or your account has no credit. Check both in the developer console.' },
      { q: 'What happened to GPT Image 1?', a: 'OpenAI’s docs say gpt-image-1 was shut down on October 23, 2026. Pixoshot now offers GPT Image 2.6 and 2.5, and older saved settings switch to GPT Image 2.6 Sunburst automatically.' },
      { q: 'How much do OpenAI image models cost?', a: 'They are priced per token, so cost depends on image size and quality. See the OpenAI pricing page for current rates.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-nano-banana-3-api-key'],
    sources: [
      { label: 'OpenAI quickstart', url: 'https://developers.openai.com/api/docs/quickstart' },
      { label: 'OpenAI image generation guide', url: 'https://developers.openai.com/api/docs/guides/image-generation' },
      { label: 'API Organization Verification', url: 'https://help.openai.com/en/articles/10910291-api-organization-verification' },
      { label: 'OpenAI API keys', url: 'https://platform.openai.com/api-keys' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-flux-2-pro-api-key-bfl',
    topic: 'API keys',
    title: 'How to Get a FLUX.2 Pro API Key from Black Forest Labs (2026)',
    description:
      'Get a Black Forest Labs API key for FLUX.2 Pro: create a BFL account, add credits, generate a key in the dashboard and paste it into Pixoshot.',
    heading: 'How to get a FLUX.2 Pro API key',
    answer:
      'Create an account on the Black Forest Labs dashboard at dashboard.bfl.ai, buy credits, open the API keys section and create a key. Copy it and paste it into Pixoshot Settings under Black Forest Labs. One credit is $0.01, and FLUX.2 Pro is billed per megapixel from your credits.',
    steps: [
      { name: 'Create a BFL account', text: 'Open dashboard.bfl.ai and sign up.' },
      { name: 'Add credits', text: 'API calls are billed in credits, where 1 credit is $0.01. Buy some in the dashboard.' },
      { name: 'Create an API key', text: 'Open the API keys section and create a new key. Copy it.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose Black Forest Labs, paste the key and save. Pick FLUX.2 Pro in the studio.' },
    ],
    sections: [
      {
        heading: 'Notes',
        bullets: [
          'FLUX.2 Pro does not support every Nano Banana 3 control such as Google Search grounding or 8K output.',
          'If your credits run out, the API returns an HTTP 402 error. Add credits in the dashboard.',
          'See docs.bfl.ai for the current endpoints, limits and pricing.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Where do I get a Black Forest Labs API key?', a: 'In the BFL dashboard at dashboard.bfl.ai, under API keys.' },
      { q: 'Is FLUX.2 Pro free?', a: 'No. BFL lists FLUX.2 Pro from about $0.03 per megapixel for text-to-image and $0.045 for editing, charged from credits. A 1 MP image is a few cents. Check bfl.ai/pricing for current rates.' },
      { q: 'Which model should I pick for product photos?', a: 'Nano Banana 3 has the most product-photo controls. FLUX.2 Pro is a good alternative for stylised scenes.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-nano-banana-3-api-key'],
    sources: [
      { label: 'Black Forest Labs docs', url: 'https://docs.bfl.ai' },
      { label: 'BFL dashboard', url: 'https://dashboard.bfl.ai' },
    ],
    updated: UPDATED,
  },
];
