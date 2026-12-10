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
      'Copy the key. It usually starts with AIza.',
      'Image models need billing. Open the project in AI Studio and set up a paid plan, then paste the key in the box above.',
    ],
    billing: 'Billed to your Google Cloud project. Check the current image prices on the Gemini API pricing page before large batches.',
    docsUrl: 'https://ai.google.dev/gemini-api/docs/api-key',
    docsLabel: 'Gemini API key docs',
    keyShape: 'Starts with AIza',
    guideSlug: 'get-nano-banana-3-api-key',
    tip: 'Nano Banana 3 is new, so access may be limited to some accounts at first. If a request says the model is not found, try Nano Banana Pro.',
  },
  bfl: {
    id: 'bfl',
    name: 'Black Forest Labs',
    models: ['FLUX.2 Pro'],
    keyUrl: 'https://dashboard.bfl.ai',
    keyUrlLabel: 'Open the BFL dashboard',
    steps: [
      'Open the Black Forest Labs dashboard and create an account.',
      'Add credits in the billing section. API calls use prepaid credits.',
      'Open the API keys section and create a new key.',
      'Copy the key and paste it in the box above.',
    ],
    billing: 'Prepaid credits, charged per image. See the BFL pricing page for the current FLUX.2 Pro rate.',
    docsUrl: 'https://docs.bfl.ai',
    docsLabel: 'BFL API docs',
    keyShape: 'A long random string',
    guideSlug: 'get-flux-2-pro-api-key-bfl',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    models: ['GPT Image 1'],
    keyUrl: 'https://platform.openai.com/api-keys',
    keyUrlLabel: 'Open OpenAI API keys',
    steps: [
      'Sign in to the OpenAI API platform. This is separate from a ChatGPT subscription.',
      'Add a payment method and some credit under billing.',
      'GPT Image 1 may require API organization verification. Verify your organization in the platform settings if requests are rejected.',
      'Open API keys, choose Create new secret key, and copy it. It is shown only once.',
      'Paste the key in the box above.',
    ],
    billing: 'Pay as you go from your OpenAI credit balance, charged per generated image.',
    docsUrl: 'https://platform.openai.com/docs/quickstart',
    docsLabel: 'OpenAI quickstart',
    keyShape: 'Starts with sk-',
    guideSlug: 'get-openai-api-key-gpt-image-1',
    tip: 'ChatGPT Plus does not include API access. You need API billing.',
  },
};
