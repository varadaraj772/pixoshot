# Adding a model or provider

Pixoshot keeps provider facts, capability flags and UI controls in one place. Follow this
checklist so the studio, model pages, catalog and docs stay in sync.

## 1. Adapter

Add or extend an adapter in `src/server/adapters/` and export it from `adapters/index.ts`.
The adapter maps Pixoshot's request shape to the provider REST API and returns image assets.
Keep timeouts, error mapping and image downloads inside the adapter.

## 2. Registry entry

Register the model in `src/server/adapters/registry.ts`. Declare every capability the model
supports. These flags are sent to the browser by `GET /api/v2/models` and drive the studio
controls, server validation and the public capability list.

| Flag | What it enables |
| --- | --- |
| `supports_image_editing` | Editing an input image |
| `supports_multi_turn` | Multi-turn sessions |
| `max_reference_images` | Reference image limit |
| `supports_transparency` | Transparent PNG output |
| `supports_binary_mask` + `max_mask_resolution` + `max_mask_pixels` | Binary mask editing |
| `supports_soft_mask` | Visual annotation editing |
| `supports_layer_decomposition` | RGBA layer export |
| `supports_svg_layering` | Editable SVG output |
| `supports_upscale` | Native 2K/4K/8K upscale |
| `supported_resolutions` / `supported_aspect_ratios` | Output sizes |
| `options` | Provider-specific controls (quality, format, seed, safety, grounding) |
| `status` | `available`, `experimental`, `deprecated` or `unavailable` |

Only set a flag when the provider documents the capability. If a control is missing from the
registry, Pixoshot hides it instead of sending an unsupported request.

## 3. Catalog and sources

Add the model to `src/app/content/providerCatalog.ts`:

- Studio id (`studioId`) that matches the registry key.
- List price, reference limit, sizes and features.
- At least one official source URL used for the facts.
- Update `CATALOG_CHECKED` only after re-reading the official docs.

Add the key steps to `src/app/content/providerDocs.ts` when this is a new provider. New
providers also need an entry in `src/types/providers.ts` (`PROVIDER_IDS`), `PROVIDER_KEY_CONFIG`
in `src/app/lib/providerKeys.ts`, and the env var mapping in `src/server/providerEnv.ts`.
Tests in `src/test/providerParity.test.ts` fail until every list agrees.

## 4. Capability docs

The model page and the studio read capabilities from the registry, so they update
automatically. If the model introduces a capability Pixoshot has never exposed before:

1. Add it to `src/app/lib/modelCapabilities.ts`.
2. Add a row to the table in `src/app/content/guidesCapabilities.ts`.
3. Show the control where the access text says.

## 5. Availability sync

If the provider has a documented model-list endpoint, add it to `scripts/sync-providers.mjs`
and to the table in `docs/PROVIDER_UPDATES.md`. The daily workflow writes
`src/app/content/providerAvailability.json`, and model and provider pages show a **Listed** or
**Not listed** badge with the check date. Providers without an endpoint keep the previous
entry and show no badge.

The sync also prints live model ids that are not in the registry, which is the prompt to add
an adapter and capability flags for a new model.

## 6. Verify

```bash
npm run typecheck
npm run lint
npm test
npm run verify:sources
BYOK_COOKIE_SECRET=test npm run build
```

`verify:sources` fails on a 404/410/5xx/network error. A 401/403/429 is reported as blocked:
several provider consoles intentionally reject automated requests.

Before publishing, run one real generation with a live key for the new model. Mocked tests
cannot catch provider schema changes. Update the `experimental` flag only after that run.
