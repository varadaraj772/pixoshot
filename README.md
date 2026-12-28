# Pixoshot

Open-source, bring-your-own-key AI studio that turns raw product photos into marketplace-ready listing images for Amazon, Shopify, eBay, Walmart, Etsy and social. Use Nano Banana 3, GPT Image, FLUX, Seedream and more from one place, and compare their prices and features in the built-in providers catalog.

## Features

- **Marketplace presets:** Amazon Main (2000x2000, pure white, ~85% product fill), Shopify Hero, eBay Main, Walmart Main, Etsy Listing, plus Lifestyle, Infographic and Studio.
- **Social and ad presets:** Instagram Feed (1080x1350), Story/Reel (1080x1920), Pinterest Pin (1000x1500) and a 21:9 web banner, each cropped to its exact size.
- **One-click packs:** a marketplace listing pack and a social pack, one click per photo, exported as a ZIP. Marketplace rules change, so confirm current requirements in your seller dashboard.
- **Editing:** multi-turn editing sessions, product reference profiles, before/after slider, mask-based edits.
- **Layers:** layer decomposition (Nano Banana 3 and Seedream 5.5) and editable SVG layering.
- **Nano Banana 3 harness:** 1K to 8K output, 14 aspect ratios, thinking levels, Google Search grounding, native upscaling, per-request cost estimates, and automatic output verification (exact size, file weight, product fill, pure-white border) for every white-background and fixed-size preset.
- **Free checkers:** in-browser image compliance checkers for Amazon, Shopify, eBay, Walmart, Etsy, Instagram and Pinterest.
- **Export:** platform-ready ZIP with per-image filenames.
- **Multi-provider:** one studio for Google Gemini (Nano Banana 3, 2.1, Pro), OpenAI (GPT Image 2.6 and 2.5), Black Forest Labs (FLUX 3.1, FLUX 3, FLUX 3 Klein, FLUX.2 Pro, Max, Flex, Klein), plus experimental xAI Grok Imagine, ByteDance Seedream 5.5, direct Ideogram, Luma and Kling, and fal.ai (MAI-Image 2.7, FLUX 3.1, Ideogram 4.6, Kling, Luma). Each model exposes its own options (quality, format, seed, safety, grounding and more) and you see an estimated cost before you generate.
- **Providers hub:** a built-in catalog at `/providers` with models, reference limits, sizes, list prices, official sources and step-by-step API key guides for every provider, plus a page for each model.
- **Capability transparency:** every model page and the studio list each capability the model declares (reference limits, multi-turn, masks, transparency, layers, editable SVG, native upscaling, search grounding and provider options), generated from the same registry the server validates. See the capability guide at `/guides/model-capabilities`.
- **Compliance exports:** every raster download and ZIP embeds IPTC `DigitalSourceType` AI provenance (Google Merchant Center), supports the Amazon `contains-synthetic-performer` keyword, and preserves the bytes without re-encoding. See `/guides/ai-image-disclosure`.
- **Product fidelity check:** generated images are compared with the source photo on silhouette, product colour and proportions, and the result is shown in the preview and gallery.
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

Open http://localhost:3000. Add a provider API key (Gemini, OpenAI, BFL, xAI, BytePlus, Ideogram, Luma, Kling, Foundry, Qwen or fal) in Settings, upload a product photo and pick a preset. Keys are stored in an encrypted httpOnly cookie; set `BYOK_COOKIE_SECRET` in production.

For hosting, environment variables, shared rate limiting and a release checklist, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Providers and status

| Provider | Models | Status |
| --- | --- | --- |
| Google Gemini | Nano Banana 3, 2.1, 2 Lite, Pro | Tested path, default |
| OpenAI | GPT Image 2.6 and 2.5 (Sunburst, Flare) | Follows official docs, mocked tests |
| Black Forest Labs | FLUX 3.1, 3, 3 Klein, FLUX.2 Pro, Max, Flex, Klein | Follows official docs, mocked tests |
| xAI, ByteDance, Ideogram, Luma, Kling, Microsoft Foundry, Alibaba Qwen-Image, fal.ai | See `/providers` | Experimental, not yet tried with a live key |

Prices and limits in the catalog were read from official docs and carry a checked date. They change often, so confirm them in each provider console. The catalog lives in `src/app/content/providerCatalog.ts`. Add a provider by writing an adapter in `src/server/adapters/`, registering models in `registry.ts` and adding catalog and key-guide entries.

Providers with a per-account host (Microsoft Foundry, Alibaba Qwen-Image) ask for an endpoint in Settings. It is checked against an allow-list of the provider's own domains before any request, so your key is never sent elsewhere.

Not built yet: OpenAI masks, SVG and GIF output, and Gemini segmentation tasks.

## Tests

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e   # installs browsers once with: npx playwright install chromium
npm run verify:sources
```

`npm test` covers adapters, image pipeline, storage, services and route validation with Vitest. `npm run test:e2e` boots the app and runs browser smoke tests, a mocked generation flow, dialog checks and axe accessibility scans with Playwright. `npm run lighthouse` audits the production landing page against the budgets in `.lighthouserc.js`. `npm run verify:sources` checks every official documentation link used by the content. `npm run smoke:live` is a manual live-provider check with your keys; see [docs/LIVE_SMOKE.md](docs/LIVE_SMOKE.md). CI runs audit, lint, typecheck, unit tests, build, E2E and Lighthouse on every push and pull request; a monthly workflow runs the source check.

## Limits and safety

- Uploads must be real PNG, JPEG or WebP files, sniffed from their bytes. A declared `image/*` type is not trusted.
- One upload is capped at 20MB (`MAX_UPLOAD_BYTES`) and one multipart request at 40MB (`MAX_REQUEST_BYTES`).
- Generation and editing routes are rate limited per client address. Set `TRUST_PROXY=true` when a trusted reverse proxy supplies `X-Forwarded-For`.
- API keys are encrypted in an httpOnly cookie. Settings has a **Test key** action for providers with a free key-check endpoint, and a rejected key is flagged after a 401/403.
- If the encrypted key cookie would exceed the browser's ~4KB limit, saving fails with a clear message instead of dropping every key.
- The gallery keeps the newest 50 images. When storage is full or older images are trimmed, the studio says so instead of failing silently.
- New gallery images are stored as Blobs in IndexedDB with a small JPEG thumbnail, so full-resolution data is decoded only when you preview or export. Images saved by older versions keep working through a data-URL fallback.
- Downloads and ZIPs include IPTC `DigitalSourceType` metadata. Do not strip it for Google Merchant Center; the ZIP `README.txt` repeats this.


## Project layout

```
src/
  app/                 Pages, components, client services
  app/api/             Route handlers (generate, sessions, svg-layering, byok, ...)
  app/components/      Studio UI, split by concern (generation, layers, editor)
  server/adapters/     Model registry, per-model options and provider adapters (Gemini, OpenAI, BFL, xAI, ByteDance, fal, Ideogram, Luma, Kling)
  server/pipeline/     Marketplace post-processing (sharp)
  server/svg/          SVG sanitizer
  types/               Shared TypeScript types
e2e/                   Playwright smoke, generation, dialog and axe tests
scripts/               Source-verification script
DEPLOYMENT.md          Hosting, environment and rate-limit guide
CHANGELOG.md           Notable changes
DESIGN.md              UI contract
```

## Contributing

Issues and pull requests are welcome. Please run the tests and typecheck before submitting. See [DESIGN.md](DESIGN.md) for UI rules, [docs/ADDING_A_MODEL.md](docs/ADDING_A_MODEL.md) for the model and capability checklist, and [docs/PROVIDER_UPDATES.md](docs/PROVIDER_UPDATES.md) for the automatic availability sync and the review process for prices and limits. Recent changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
