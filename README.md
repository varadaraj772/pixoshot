# Pixoshot

Open-source, bring-your-own-key AI studio that turns raw product photos into marketplace-ready listing images for Amazon and Shopify sellers.

## Features

- **Marketplace presets:** Amazon Main (2000x2000, pure white, ~85% product fill), Shopify Hero, eBay Main, Walmart Main, Etsy Listing, plus Lifestyle, Infographic and Studio.
- **Social and ad presets:** Instagram Feed (1080x1350), Story/Reel (1080x1920), Pinterest Pin (1000x1500) and a 21:9 web banner, each cropped to its exact size.
- **One-click packs:** a marketplace listing pack and a social pack, one click per photo, exported as a ZIP. Marketplace rules change, so confirm current requirements in your seller dashboard.
- **Editing:** multi-turn editing sessions, product reference profiles, before/after slider, mask-based edits.
- **Layers:** layer decomposition and editable SVG layering.
- **Nano Banana 3 harness:** 1K to 8K output, 14 aspect ratios, thinking levels, Google Search grounding, native upscaling, per-request cost estimates, and automatic output verification (exact size, file weight, product fill, pure-white border) for every white-background and fixed-size preset.
- **Free checkers:** in-browser Amazon and Shopify image compliance checkers.
- **Export:** platform-ready ZIP with per-image filenames.
- **Multi-provider:** Gemini, OpenAI (GPT Image 2.6 and 2.5), Black Forest Labs (FLUX.2 Pro), plus experimental xAI Grok Imagine, ByteDance Seedream and fal.ai (MAI-Image 2.7, FLUX 3.1, Ideogram 4.6, Kling 4, Luma Uni-1) through a common adapter layer.
- **Local-first:** your gallery stays in the browser (IndexedDB). You supply your own API keys.

## Stack

- Next.js (App Router), React, Tailwind CSS v4, TypeScript
- Server-side API routes in the same app: provider adapters, `sharp` image processing, SVG sanitizer
- No database and no accounts

## Quick start

Requirements: Node 20+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Add a provider API key (Gemini, OpenAI or BFL) in Settings, upload a product photo and pick a preset. Keys are stored in an encrypted httpOnly cookie; set `BYOK_COOKIE_SECRET` in production.

## Tests

```bash
npm test
npm run typecheck
```

## Project layout

```
src/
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
