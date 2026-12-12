# Live provider smoke test

Mocked tests prove the app flow. They cannot prove that a provider still accepts the request
shape Pixoshot sends. `npm run smoke:live` runs the real adapters against real keys, one cheap
generation per configured provider, and optionally probes each declared capability.

It never runs in CI and never uses your Settings cookie. Keys come from environment variables.

## Usage

```bash
# 1. Show the plan and the known list-price cost. No network calls.
GOOGLE_AI_API_KEY=... npm run smoke:live

# 2. Actually call the configured providers.
GOOGLE_AI_API_KEY=... npm run smoke:live -- --yes

# 3. Test one model and every capability it declares.
npm run smoke:live -- --model=nano-banana-3 --capability=all --yes

# 4. Test one capability on one provider.
npm run smoke:live -- --provider=openai --capability=transparency --yes

# 5. Keep the generated images for inspection.
npm run smoke:live -- --provider=gemini --capability=all --yes --out=.smoke-live
```

Without `--yes` the script only prints the plan. That is deliberate: every real run spends
provider credit.

## Environment variables

| Provider | Key | Extra |
| --- | --- | --- |
| Gemini | `GOOGLE_AI_API_KEY` | |
| OpenAI | `OPENAI_API_KEY` | |
| Black Forest Labs | `BFL_API_KEY` | |
| xAI | `XAI_API_KEY` | |
| ByteDance Seedream | `BYTEPLUS_API_KEY` | |
| fal.ai | `FAL_KEY` | |
| Ideogram | `IDEOGRAM_API_KEY` | |
| Luma | `LUMA_API_KEY` | |
| Kling | `KLING_API_KEY` | |
| Microsoft Foundry | `FOUNDRY_API_KEY` | `FOUNDRY_ENDPOINT` |
| Alibaba Qwen | `DASHSCOPE_API_KEY` | `QWEN_ENDPOINT` |

Providers without a key are skipped. Foundry and Qwen also need their per-account endpoint.

## What the default run checks

- Picks one model per provider, preferring the studio default (`nano-banana-3`) for Gemini.
- Sends a 768x768 product-like PNG with a short studio prompt at 1K, the model's safest ratio.
- Prints status, latency, output dimensions, MIME type, alpha channel, interaction id and
  known list-price cost.
- Exits 1 if any configured provider fails, so it can gate a release manually.

## Capability probes

Use `--capability=` with one of `generation`, `transparency`, `mask`, `multi-turn`, `layers`,
`svg`, `upscale`, or `all`.

| Probe | What it validates |
| --- | --- |
| `transparency` | The returned asset has an alpha channel and a PNG MIME type |
| `mask` | Binary mask upload is accepted |
| `multi-turn` | First turn returns an interaction id and the second turn keeps context |
| `layers` | Layer decomposition returns layers and alignment metadata |
| `svg` | SVG layering returns sanitized layers and dimensions |
| `upscale` | Native upscale returns a larger image |

Unsupported probes are reported as skipped, not failed. A probe that a model declares but
that returns the wrong shape is a failure and needs an adapter fix.

## Release checklist

- [ ] Run the default smoke for every provider you expose.
- [ ] Run `--capability=all` for at least one flagship per provider.
- [ ] Remove the `experimental` note from the provider catalog only after a real success.
- [ ] If a provider key fails, use **Test key** in Settings first: it calls the free
      model-list endpoint and does not generate an image.
- [ ] Never commit keys or paste them into issues.
