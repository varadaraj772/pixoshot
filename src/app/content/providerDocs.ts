import type { ProviderId } from '../../types/providers';

export interface ProviderDoc {
  id: ProviderId;
  name: string;
  models: string[];
  /** Where to create the key. */
  keyUrl: string;
  keyUrlLabel: string;
  steps: string[];
  billing: string;
  docsUrl: string;
  docsLabel: string;
  keyShape: string;
  /** Full guide on this site. */
  guideSlug: string;
  tip?: string;
}

/** Console layouts change, so the steps stay short and every card links to the provider's own docs. */
export const PROVIDER_DOCS: Record<ProviderId, ProviderDoc> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    models: ['Nano Banana 3', 'Nano Banana Pro', 'Nano Banana 2 (legacy)'],
    keyUrl: 'https://aistudio.google.com/apikey',
    keyUrlLabel: 'Open Google AI Studio API keys',
    steps: [
      'Open Google AI Studio and sign in with a Google account.',
      'Choose Create API key and pick a Google Cloud project, or let AI Studio create one.',
      'Copy the key and keep it private.',
      'Gemini image models, including Nano Banana 3, are not on the free tier. Set up billing for the project in AI Studio, then paste the key in the box above.',
    ],
    billing: 'Billed to your Google Cloud project. Check the current image prices on the Gemini API pricing page before large batches.',
    docsUrl: 'https://aistudio.google.com/docs/api-key',
    docsLabel: 'Gemini API key docs',
    keyShape: 'Created in AI Studio',
    guideSlug: 'get-nano-banana-3-api-key',
    tip: 'Nano Banana 3 has no free API tier. You need a paid, billing-enabled project. If a request says the model is not found, check billing and try Nano Banana Pro.',
  },
  bfl: {
    id: 'bfl',
    name: 'Black Forest Labs',
    models: ['FLUX.2 Pro'],
    keyUrl: 'https://dashboard.bfl.ai',
    keyUrlLabel: 'Open the BFL dashboard',
    steps: [
      'Open the Black Forest Labs dashboard and create an account.',
      'Buy credits (1 credit is $0.01). API calls stop with an error when credits run out.',
      'Open the API keys section and create a new key.',
      'Copy the key and paste it in the box above.',
    ],
    billing: 'Credit-based. BFL lists FLUX.2 Pro from about $0.03 per megapixel for text-to-image and $0.045 for editing, so a 1 MP image is a few cents. See bfl.ai/pricing.',
    docsUrl: 'https://docs.bfl.ai',
    docsLabel: 'BFL API docs',
    keyShape: 'A long random string',
    guideSlug: 'get-flux-2-pro-api-key-bfl',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    models: ['GPT Image 2.6 Sunburst', 'GPT Image 2.6 Flare', 'GPT Image 2.5 Sunburst', 'GPT Image 2.5 Flare'],
    keyUrl: 'https://platform.openai.com/api-keys',
    keyUrlLabel: 'Open OpenAI API keys',
    steps: [
      'Sign in to the OpenAI API platform. This is separate from a ChatGPT subscription.',
      'Add a payment method and some credit under billing.',
      'OpenAI may ask you to complete API Organization Verification before you can use GPT Image models. Do it in the developer console if requests are rejected.',
      'Open API keys, choose Create new secret key, and copy it. It is shown only once.',
      'Paste the key in the box above.',
    ],
    billing: 'Pay as you go from your OpenAI credit balance. Image models are priced per token, so cost depends on size and quality. See the OpenAI pricing page.',
    docsUrl: 'https://developers.openai.com/api/docs/quickstart',
    docsLabel: 'OpenAI quickstart',
    keyShape: 'Secret key shown once',
    guideSlug: 'get-openai-api-key-for-image-generation',
    tip: 'ChatGPT Plus does not include API access. You need API billing.',
  },
  xai: {
    id: 'xai',
    name: 'xAI',
    models: ['Grok Imagine 2.0'],
    keyUrl: 'https://console.x.ai',
    keyUrlLabel: 'Open the xAI console',
    steps: [
      'Open the xAI console and sign in or create an account.',
      'Add billing or credits to the team if the console asks for it.',
      'Open the API keys page and create a new key.',
      'Copy the key and paste it in the box above.',
    ],
    billing: 'Pay per image. xAI lists Grok Imagine at about $0.02 to $0.04 per generated image. Edits also bill the input image.',
    docsUrl: 'https://docs.x.ai/docs/guides/image-generations',
    docsLabel: 'xAI image docs',
    keyShape: 'Created in the xAI console',
    guideSlug: 'get-xai-grok-imagine-api-key',
    tip: 'Experimental in Pixoshot: this integration follows xAI’s docs but has not been tested against the live API.',
  },
  bytedance: {
    id: 'bytedance',
    name: 'ByteDance (BytePlus ModelArk)',
    models: ['Seedream 5.5'],
    keyUrl: 'https://console.byteplus.com/ark',
    keyUrlLabel: 'Open BytePlus ModelArk',
    steps: [
      'Create or sign in to a BytePlus account and open the ModelArk console.',
      'Activate the Seedream model on the model activation page.',
      'Open API Key Management and create an API key.',
      'Copy the key and paste it in the box above.',
    ],
    billing: 'Pay per image through your BytePlus account. Third-party listings show about two cents per image at 2K. Check the ModelArk pricing page.',
    docsUrl: 'https://docs.byteplus.com/docs/en/modelark/image-generation-api',
    docsLabel: 'ModelArk image API docs',
    keyShape: 'Created in ModelArk API Key Management',
    guideSlug: 'get-seedream-api-key-byteplus',
    tip: 'Experimental in Pixoshot. BytePlus availability and the model name can vary by account and region.',
  },
  fal: {
    id: 'fal',
    name: 'fal.ai',
    models: ['MAI-Image 2.7', 'MAI-Image 2.7 Flash', 'FLUX 3.1', 'Ideogram 4.6', 'Kling Image 4.0', 'Luma Uni-1'],
    keyUrl: 'https://fal.ai/dashboard/keys',
    keyUrlLabel: 'Open fal API keys',
    steps: [
      'Sign in to fal.ai and add credits in the billing section.',
      'Open the API keys page in the dashboard.',
      'Create a key. Copy it right away.',
      'Paste it in the box above. One fal key unlocks every fal model in Pixoshot.',
    ],
    billing: 'Prepaid credits, charged per request. Prices differ by model, so check each model page on fal.ai.',
    docsUrl: 'https://fal.ai/docs/model-apis/quickstart',
    docsLabel: 'fal quickstart',
    keyShape: 'Created in the fal dashboard',
    guideSlug: 'get-fal-api-key',
    tip: 'Experimental in Pixoshot. fal hosts many models with slightly different inputs, so some may need adjustment.',
  },
  ideogram: {
    id: 'ideogram',
    name: 'Ideogram (direct API)',
    models: ['Ideogram 4.6 Precise Edit'],
    keyUrl: 'https://ideogram.ai',
    keyUrlLabel: 'Open Ideogram',
    steps: [
      'Sign in at ideogram.ai and open Settings, then API.',
      'Create a key and copy it. It is shown only once.',
      'Buy prepaid credits, starting at $10.',
      'Paste the key in the box above.',
    ],
    billing: 'Prepaid credits. Use the dry run option to see a price quote before you commit.',
    docsUrl: 'https://developer.ideogram.ai',
    docsLabel: 'Ideogram API docs',
    keyShape: 'Created in Ideogram API settings',
    guideSlug: 'get-ideogram-api-key',
    tip: 'Experimental in Pixoshot: this integration follows the official docs but has not been tested against the live API.',
  },
  luma: {
    id: 'luma',
    name: 'Luma (direct API)',
    models: ['Luma Uni-1', 'Luma Uni-1 Max'],
    keyUrl: 'https://platform.lumalabs.ai',
    keyUrlLabel: 'Open the Luma platform',
    steps: [
      'Create an account at platform.lumalabs.ai.',
      'Generate an API key in the developer dashboard and copy it.',
      'Set up pay-as-you-go billing.',
      'Paste the key in the box above.',
    ],
    billing: 'Billed in credits per edit: 15 for Uni-1 and 35 for Uni-1 Max. The dollar value of a credit depends on your plan.',
    docsUrl: 'https://docs.agents.lumalabs.ai',
    docsLabel: 'Luma Agents API docs',
    keyShape: 'Created in the Luma developer dashboard',
    guideSlug: 'get-luma-api-key',
    tip: 'Experimental in Pixoshot: this integration follows the official docs but has not been tested against the live API.',
  },
  kling: {
    id: 'kling',
    name: 'Kling (direct API)',
    models: ['Kling Image 4.0'],
    keyUrl: 'https://kling.ai',
    keyUrlLabel: 'Open Kling AI',
    steps: [
      'Sign in to the Kling AI console.',
      'Create a new API key and copy it. It is shown only once.',
      'Add balance or a resource pack.',
      'Paste the key in the box above.',
    ],
    billing: '$0.063 per 2K image and $0.094 per 4K image, plus $0.003 per reference image.',
    docsUrl: 'https://kling.ai/document-api',
    docsLabel: 'Kling API docs',
    keyShape: 'Created in the Kling AI console',
    guideSlug: 'get-kling-api-key',
    tip: 'Experimental in Pixoshot: this integration follows the official docs but has not been tested against the live API.',
  },
};
