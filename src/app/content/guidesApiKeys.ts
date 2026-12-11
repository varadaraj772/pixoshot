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
      'An API key is a secret code that lets an app call an AI model on your account, so you pay the provider directly per image instead of a subscription. Pixoshot supports six: Google Gemini (Nano Banana 3 and Pro), OpenAI (GPT Image 2.6 and 2.5), Black Forest Labs (FLUX.2 Pro), xAI (Grok Imagine), ByteDance (Seedream) and fal.ai, one key that covers MAI-Image, FLUX 3.1, Ideogram, Kling and Luma.',
    sections: [
      {
        heading: 'Which key do you need?',
        table: {
          headers: ['Provider', 'Models in Pixoshot', 'Where to get the key', 'Billing'],
          rows: [
            ['Google Gemini', 'Nano Banana 3, Nano Banana Pro, Nano Banana 2', 'aistudio.google.com/apikey', 'Paid Google Cloud project (no free tier for image models), pay per image'],
            ['OpenAI', 'GPT Image 2.6 and 2.5 (Sunburst, Flare)', 'platform.openai.com/api-keys', 'API credit, priced per token'],
            ['Black Forest Labs', 'FLUX.2 Pro', 'dashboard.bfl.ai', 'Credits, priced per megapixel'],
            ['xAI', 'Grok Imagine 2.0 (experimental)', 'console.x.ai', 'Pay per image'],
            ['ByteDance BytePlus', 'Seedream 5.5 (experimental)', 'BytePlus ModelArk console', 'Pay per image'],
            ['fal.ai', 'MAI-Image 2.7, FLUX 3.1, Ideogram 4.6, Kling 4, Luma Uni-1 (experimental)', 'fal.ai/dashboard/keys', 'Prepaid credits, per request'],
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
    related: ['get-nano-banana-3-api-key', 'get-openai-api-key-for-image-generation', 'get-flux-2-pro-api-key-bfl', 'get-fal-api-key', 'nano-banana-3-pricing'],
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
  {
    slug: 'get-xai-grok-imagine-api-key',
    topic: 'API keys',
    title: 'How to Get an xAI API Key for Grok Imagine (2026)',
    description:
      'Create an xAI API key for Grok Imagine image editing: open the xAI console, add billing, create a key and add it to Pixoshot.',
    heading: 'How to get an xAI API key for Grok Imagine',
    answer:
      'Open the xAI console at console.x.ai, sign in, add billing or credits if asked, open the API keys page and create a key. Copy it and paste it into Pixoshot Settings under xAI. xAI lists Grok Imagine at about two to four cents per generated image.',
    steps: [
      { name: 'Open the xAI console', text: 'Go to console.x.ai and sign in or create an account.' },
      { name: 'Add billing', text: 'Add credits or a payment method if the console asks for it.' },
      { name: 'Create an API key', text: 'Open the API keys page and create a new key. Copy it.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose xAI, paste the key and save. Pick Grok Imagine 2.0 in the studio.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'Grok Imagine accepts up to five source images for an edit.',
          'This integration is experimental in Pixoshot. It follows xAI’s documentation but has not been tested against the live API.',
          'Edits bill the input image as well as the output.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Where do I get an xAI API key?', a: 'In the xAI console at console.x.ai, on the API keys page.' },
      { q: 'How much does Grok Imagine cost?', a: 'xAI lists about $0.02 or $0.04 per generated image depending on the model. Check the xAI docs for current rates.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'xAI image generation docs', url: 'https://docs.x.ai/docs/guides/image-generations' },
      { label: 'xAI console', url: 'https://console.x.ai' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-seedream-api-key-byteplus',
    topic: 'API keys',
    title: 'How to Get a Seedream API Key from BytePlus ModelArk (2026)',
    description:
      'Get a ByteDance Seedream API key: create a BytePlus account, activate Seedream in ModelArk, create an API key and add it to Pixoshot.',
    heading: 'How to get a Seedream API key',
    answer:
      'Create a BytePlus account, open the ModelArk console, activate the Seedream model, then open API Key Management and create a key. Copy it and paste it into Pixoshot Settings under ByteDance. Seedream accepts up to ten reference images and supports transparent backgrounds.',
    steps: [
      { name: 'Open BytePlus ModelArk', text: 'Sign in to BytePlus and open the ModelArk console.' },
      { name: 'Activate the model', text: 'Activate Seedream on the model activation page. Some accounts use an endpoint ID instead of the model name.' },
      { name: 'Create an API key', text: 'Open API Key Management and create a key. Copy it.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose ByteDance, paste the key and save. Pick Seedream 5.5 in the studio.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'Seedream 5.5 accepts up to ten reference images and outputs up to about eight megapixels.',
          'Availability and the exact model name can differ by account and region.',
          'This integration is experimental in Pixoshot and has not been tested against the live API.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Where do I get a Seedream API key?', a: 'In the BytePlus ModelArk console, under API Key Management, after activating the model.' },
      { q: 'Does Seedream support transparent backgrounds?', a: 'BytePlus documents a transparent background option for Seedream 5.5 with PNG output.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'BytePlus ModelArk image generation API', url: 'https://docs.byteplus.com/docs/en/modelark/image-generation-api' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-fal-api-key',
    topic: 'API keys',
    title: 'How to Get a fal.ai API Key for MAI-Image, FLUX 3.1, Ideogram and Kling (2026)',
    description:
      'Get one fal.ai API key to use MAI-Image 2.7, FLUX 3.1, Ideogram 4.6, Kling Image 4.0 and Luma Uni-1 in Pixoshot. Steps, billing and notes.',
    heading: 'How to get a fal.ai API key',
    answer:
      'Sign in to fal.ai, add credits, open the API keys page in the dashboard and create a key. Paste it into Pixoshot Settings under fal.ai. One fal key unlocks many hosted image models, including MAI-Image 2.7, FLUX 3.1, Ideogram 4.6, Kling Image 4.0 and Luma Uni-1.',
    steps: [
      { name: 'Create a fal account', text: 'Sign in at fal.ai.' },
      { name: 'Add credits', text: 'fal uses prepaid credits. Add some in the billing section.' },
      { name: 'Create an API key', text: 'Open fal.ai/dashboard/keys and create a key. Copy it right away.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose fal.ai, paste the key and save. Pick a fal model in the studio.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'One key covers every fal model, which is the easiest way to try several providers.',
          'Each model has its own price. Check the model page on fal.ai.',
          'These models are experimental in Pixoshot because fal inputs differ slightly between models and have not been tested live.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Why use fal instead of each provider directly?', a: 'One account and one key for many models, with no separate Azure, BytePlus or Ideogram setup.' },
      { q: 'Is fal free?', a: 'No. fal uses prepaid credits charged per request.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-xai-grok-imagine-api-key'],
    sources: [
      { label: 'fal quickstart', url: 'https://fal.ai/docs/model-apis/quickstart' },
      { label: 'fal API keys', url: 'https://fal.ai/dashboard/keys' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-ideogram-api-key',
    topic: 'API keys',
    title: 'How to Get an Ideogram API Key for Precise Edit (2026)',
    description:
      'Create an Ideogram API key, buy prepaid credits and use Ideogram 4.6 Precise Edit in Pixoshot. Steps, billing and notes.',
    heading: 'How to get an Ideogram API key',
    answer:
      'Sign in to ideogram.ai, open Settings, then API, create a key and copy it, because it is shown once. Add prepaid credits, then paste the key into Pixoshot Settings under Ideogram.',
    steps: [
      { name: 'Sign in to Ideogram', text: 'Open ideogram.ai and sign in.' },
      { name: 'Open the API settings', text: 'Use the avatar menu, then Settings, then API.' },
      { name: 'Create a key', text: 'Choose Create key and copy it at once. It is shown only once.' },
      { name: 'Add credits', text: 'Ideogram API usage is prepaid. Credits start at $10.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose Ideogram (direct), paste the key and save.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'Image URLs from the API expire after 24 hours, and Pixoshot downloads the result immediately.',
          'The default limit is 10 images in progress per organization.',
          'The direct edit price is not published as a table. Ideogram offers a dry run that returns a price quote without billing.',
          'Experimental in Pixoshot: not yet tested against the live API.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Can I use Ideogram through fal instead?', a: 'Yes. A fal key reaches Ideogram 4.6 as well, with fal pricing.' },
      { q: 'Is the Ideogram API free?', a: 'No. Usage draws down prepaid credits.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'Ideogram API docs', url: 'https://developer.ideogram.ai' },
      { label: 'Ideogram', url: 'https://ideogram.ai' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-luma-api-key',
    topic: 'API keys',
    title: 'How to Get a Luma API Key for Uni-1 Image Edits (2026)',
    description:
      'Create a Luma Agents API key and use Uni-1 and Uni-1 Max image edits in Pixoshot. Steps, billing and notes.',
    heading: 'How to get a Luma API key',
    answer:
      'Create an account at platform.lumalabs.ai, generate an API key in the developer dashboard and copy it, because it is shown once. Paste it into Pixoshot Settings under Luma.',
    steps: [
      { name: 'Create a Luma platform account', text: 'Open platform.lumalabs.ai and sign up.' },
      { name: 'Generate a key', text: 'Create an API key in the developer dashboard and copy it. It is shown once.' },
      { name: 'Set up billing', text: 'Pay as you go has no minimum spend. Auto reload can be configured in the dashboard.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose Luma (direct), paste the key and save.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'Edits are billed in credits: 15 for Uni-1 and 35 for Uni-1 Max, plus 1 per extra reference. The dollar value of a credit depends on your plan.',
          'Edit output is 2K and follows the source image shape.',
          'Result links are valid for one hour, and Pixoshot downloads at once.',
          'Experimental in Pixoshot: not yet tested against the live API.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Can I use Luma through fal instead?', a: 'Yes. fal lists Luma Uni-1 edit at $0.042 plus $0.003 per image.' },
      { q: 'Does the aspect ratio setting apply?', a: 'No. For edits the output follows the source image.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'Luma Agents API docs', url: 'https://docs.agents.lumalabs.ai' },
      { label: 'Luma platform', url: 'https://platform.lumalabs.ai' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-kling-api-key',
    topic: 'API keys',
    title: 'How to Get a Kling API Key for Kling Image 4.0 (2026)',
    description:
      'Create a Kling API key and use Kling Image 4.0 at 2K and 4K in Pixoshot. Steps, billing and notes.',
    heading: 'How to get a Kling API key',
    answer:
      'Sign in to the Kling AI console, create an API key and copy it, because it is shown once. Add credit or a resource pack, then paste the key into Pixoshot Settings under Kling.',
    steps: [
      { name: 'Open the Kling AI console', text: 'Sign in at kling.ai and open the API console.' },
      { name: 'Create an API key', text: 'Choose Create a new API key and copy it. It is shown once. You can restrict it to an IP address.' },
      { name: 'Add balance', text: 'Kling bills from balances and resource packs.' },
      { name: 'Paste it into Pixoshot', text: 'Open Settings, choose Kling (direct), paste the key and save.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'Image 4.0 costs $0.063 at 2K, $0.094 at 4K and $0.157 at 8K, plus $0.003 per reference image. Pixoshot offers 2K and 4K.',
          'Result URLs are kept for 30 days.',
          'Experimental in Pixoshot: not yet tested against the live API.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Can I use Kling through fal instead?', a: 'Yes. fal lists the same per image prices.' },
      { q: 'Which host does Pixoshot call?', a: 'The Singapore host, api-singapore.klingai.com.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'Kling API docs', url: 'https://kling.ai/document-api' },
      { label: 'Kling AI', url: 'https://kling.ai' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-microsoft-foundry-mai-api-key',
    topic: 'API keys',
    title: 'How to Use MAI-Image 2.7 from Microsoft Foundry in Pixoshot (2026)',
    description:
      'Deploy MAI-Image 2.7 in Microsoft Foundry, copy your endpoint and key, and use them in Pixoshot. Steps and notes.',
    heading: 'How to use MAI-Image 2.7 from Microsoft Foundry',
    answer:
      'Deploy MAI-Image-2.7 in a Foundry project, naming the deployment MAI-Image-2.7, then copy the resource endpoint (ending in .services.ai.azure.com) and a key. Paste both into Pixoshot Settings under Microsoft Foundry.',
    steps: [
      { name: 'Prepare Azure', text: 'You need an Azure subscription and a Foundry project in a supported region, with the Cognitive Services Contributor role.' },
      { name: 'Deploy the model', text: 'Deploy MAI-Image-2.7 with the Global Standard SKU and name the deployment MAI-Image-2.7. Pixoshot sends that name as the model.' },
      { name: 'Copy endpoint and key', text: 'From the resource, copy the endpoint ending in .services.ai.azure.com and one of its keys.' },
      { name: 'Paste both into Pixoshot', text: 'Open Settings, choose Microsoft Foundry, enter the endpoint and the key and save.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'MAI-Image 2.7 is in preview on Foundry.',
          'Pixoshot only accepts endpoints that end in .services.ai.azure.com, so your key is never sent to another host.',
          'Azure prices were not readable from Azure itself. Check your portal before large batches.',
          'Experimental in Pixoshot: not yet tested against the live API.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Do I have to use Azure?', a: 'No. The same models are available through a fal key with published prices.' },
      { q: 'Why does Pixoshot ask for an endpoint?', a: 'Each Foundry resource has its own address, so Pixoshot cannot guess it.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'Deploy MAI image models in Foundry', url: 'https://learn.microsoft.com/azure/ai-foundry/' },
    ],
    updated: UPDATED,
  },
  {
    slug: 'get-qwen-image-api-key',
    topic: 'API keys',
    title: 'How to Get an Alibaba Qwen-Image API Key for Model Studio (2026)',
    description:
      'Create a Model Studio API key and workspace endpoint to use Qwen-Image 2.0 in Pixoshot. Steps and notes.',
    heading: 'How to get a Qwen-Image API key',
    answer:
      'Sign in to Alibaba Cloud Model Studio in the Singapore region, create an API key and copy your workspace endpoint (ending in .maas.aliyuncs.com). Paste both into Pixoshot Settings under Alibaba Qwen-Image.',
    steps: [
      { name: 'Open Model Studio', text: 'Sign in to Alibaba Cloud Model Studio and choose the Singapore region. Beijing uses separate keys and endpoints.' },
      { name: 'Create an API key', text: 'Create a key in the console and copy it.' },
      { name: 'Copy your endpoint', text: 'Your workspace endpoint looks like https://WORKSPACE.ap-southeast-1.maas.aliyuncs.com.' },
      { name: 'Paste both into Pixoshot', text: 'Open Settings, choose Alibaba Qwen-Image, enter the endpoint and the key and save.' },
    ],
    sections: [
      {
        heading: 'Good to know',
        bullets: [
          'Qwen-Image 2.0 is listed at about $0.035 per image and the Pro tier at $0.075 in Singapore. The edit price is not listed separately.',
          'Edits take up to 3 images and the output follows the last one.',
          'Pixoshot only accepts endpoints that end in .maas.aliyuncs.com, so your key is never sent to another host.',
          'Experimental in Pixoshot: not yet tested against the live API.',
        ],
      },
      { heading: 'Keeping the key safe', paragraphs: [SAFETY, CONFIRM] },
    ],
    faqs: [
      { q: 'Is there a cheaper way to try Qwen?', a: 'fal lists a newer Qwen-Image 3 edit model at $0.04 per 1K image.' },
      { q: 'Why does Pixoshot ask for an endpoint?', a: 'Each Model Studio workspace has its own host.' },
    ],
    cta: { label: 'Open Settings and add the key', href: '/settings' },
    related: ['ai-image-api-keys-explained', 'get-fal-api-key'],
    sources: [
      { label: 'Model Studio API key docs', url: 'https://www.alibabacloud.com/help/en/model-studio/get-api-key' },
    ],
    updated: UPDATED,
  },
];
