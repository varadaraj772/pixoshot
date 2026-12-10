# Pixoshot

Open-source, bring-your-own-key AI studio that turns raw product photos into marketplace-ready listing images for Amazon and Shopify sellers.

## Features

- **Marketplace presets:** Amazon Main (2000x2000, pure white, ~85% product fill), Shopify Hero, Lifestyle, Infographic, Studio.
- **Editing:** multi-turn editing sessions, product reference profiles, before/after slider, mask-based edits.
- **Layers:** layer decomposition and editable SVG layering.
- **Nano Banana 3 harness:** 1K to 8K output, 14 aspect ratios, thinking levels, Google Search grounding, native upscaling, per-request cost estimates, and automatic output verification (exact size, file weight, product fill, pure-white border) for Amazon and Shopify presets.
- **Free checkers:** in-browser Amazon and Shopify image compliance checkers.
- **Export:** platform-ready ZIP with per-image filenames.
- **Multi-provider:** Gemini, OpenAI (`gpt-image-1`) and Black Forest Labs (`flux-2-pro`) through a common adapter layer.
- **Local-first:** your gallery stays in the browser (IndexedDB). You supply your own API keys.

## Stack

- Next.js (App Router), React, Tailwind CSS v4, TypeScript
- Server-side API routes in the same app: provider adapters, `sharp` image processing, SVG sanitizer
- No database and no accounts

## Quick start

Requirements: Node 20+.

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Add a provider API key (Gemini, OpenAI or BFL) in Settings, upload a product photo and pick a preset. Keys are stored in an encrypted httpOnly cookie; set `BYOK_COOKIE_SECRET` in production.

## Tests

```bash
cd frontend
npm test
npm run typecheck
```

## Project layout

```
frontend/src/
  app/                 Pages, components, client services
  app/api/             Route handlers (generate, sessions, svg-layering, byok, ...)
  server/adapters/     Model registry and provider adapters (Gemini, OpenAI, BFL)
  server/pipeline/     Marketplace post-processing (sharp)
  server/svg/          SVG sanitizer
  types/               Shared TypeScript types
DESIGN.md              UI contract
```

## Contributing

Issues and pull requests are welcome. Please run the tests and typecheck before submitting. See [DESIGN.md](DESIGN.md) for UI rules.

## License

[MIT](LICENSE)
