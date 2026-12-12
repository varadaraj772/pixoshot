# Keeping provider pages up to date

Pixoshot's provider facts live in two places: the model registry
(`src/server/adapters/registry.ts`) and the public catalog (`src/app/content/providerCatalog.ts`).
Pages are statically generated, so a fact only changes when a commit changes those files and
the site redeploys.

There is no universal provider API for prices, reference limits or capability flags. The
automatic pipeline therefore splits facts into two groups.

## Automatic: model availability

Some providers publish a model-list endpoint that returns the model ids available to a key:

| Provider | Endpoint | Auth |
| --- | --- | --- |
| Gemini | `GET https://generativelanguage.googleapis.com/v1beta/models` | `x-goog-api-key` |
| OpenAI | `GET https://api.openai.com/v1/models` | Bearer |
| xAI | `GET https://api.x.ai/v1/models` | Bearer |

`npm run sync:providers` fetches those lists, normalizes the ids and writes
`src/app/content/providerAvailability.json`. If a list is unchanged, the file is not
rewritten, so the job does not create empty daily commits.

Pages read the snapshot through `modelAvailability()` and show:

- **Listed** with the check date when the provider returns the model.
- **Not listed** when the provider no longer returns it. This is a warning, not an automatic
  removal: aliases, key permissions and staged rollouts can hide a model temporarily.
- Nothing when the provider has not been synced yet.

`.github/workflows/sync-providers.yml` runs daily and commits the snapshot to the default
branch. A Vercel or container deployment then redeploys automatically.

### Enabling it

Add repository secrets with model-list permissions:

- `GOOGLE_AI_API_KEY`
- `OPENAI_API_KEY`
- `XAI_API_KEY`

A missing secret skips that provider and keeps the previous entry. The list endpoints are
free; they do not generate images.

If the default branch is protected, change the last step to open a pull request with
`peter-evans/create-pull-request` and enable auto-merge. Also note that a push made with the
default `GITHUB_TOKEN` does not trigger other GitHub Actions workflows: set a
`PROVIDER_SYNC_TOKEN` secret (a fine-grained PAT with contents write) if you want the sync
commit to run CI. Vercel and other git integrations still deploy on the push itself.

Run it locally:

```bash
npm run sync:providers          # writes the snapshot when something changed
npm run sync:providers -- --check  # exit 1 when the snapshot would change
```

The script also prints live model ids that are not yet in the Pixoshot registry. Those are
new or renamed models that need an adapter entry and capability flags.

## Review-gated: prices, limits and capabilities

Provider price and documentation pages are HTML, not stable JSON. Scraping them is fragile
and can silently publish a wrong price. Instead:

1. `npm run verify:sources` checks every official documentation URL (monthly workflow).
2. The catalog carries a checked date (`CATALOG_CHECKED`) and provider pages warn when it is
   older than 30 days.
3. A source link change or a stale-date warning is the signal to re-read the official docs
   and update `providerCatalog.ts`, the registry capability flags, and the checked date.
4. `docs/ADDING_A_MODEL.md` lists every capability flag and the tests that keep the catalog,
   registry and API in sync.

This keeps the risk where it belongs: a human confirms a price before it is published, while
model availability and new-model detection stay automatic.

## Optional: update without a deploy

The snapshot is committed, so a provider change reaches users after the bot commit and the
next deployment. If you need updates without a commit:

1. Serve `providerAvailability.json` from object storage, a KV store or a CMS.
2. Change the sync job to write there instead of the repository.
3. Fetch it in a server component with `next: { revalidate: 3600 }` and add
   `export const revalidate = 3600` to the provider pages.

That removes the deploy step but makes rendering depend on an external service. For a static
catalog, the commit-and-deploy path is simpler and keeps a reviewable history.

## What is still manual

- New models and their capability flags (masks, transparency, layers, SVG, upscaling).
- Prices, reference limits, size lists and provider notes.
- Removing a model from the catalog. A "Not listed" badge is a prompt to check, not proof of
  removal.

Everything that is automatic is derived from an official provider endpoint. Everything that
is not has a source URL, a checked date and a test.
