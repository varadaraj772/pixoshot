# Changelog

Notable changes to Pixoshot. Dates are in UTC and follow the repository history.

## 2026-12-28

### Added

- **AI provenance metadata** on every raster export (JPEG, PNG, WebP): IPTC `DigitalSourceType` in XMP without re-encoding, plus the Amazon `contains-synthetic-performer` keyword. Applied to studio, gallery, preview, layer and ZIP exports.
- **AI disclosure controls** in the image preview: source type and synthetic-person tag, persisted with the image.
- **Product fidelity check** comparing silhouette, average product colour and proportions against the source photo, shown in the preview and gallery.
- **Manual live provider smoke test** (`npm run smoke:live`): one cheap generation per configured provider plus capability probes, with dry-run cost estimates.
- **Provider availability sync**: daily workflow reads official model-list APIs for Gemini, OpenAI and xAI, shows Listed/Not listed badges and reports unmapped model IDs.
- **Capability coverage**: every registry capability is exposed on model pages and in the studio, with a capability guide at `/guides/model-capabilities`.
- **Source verification**: `npm run verify:sources` checks official documentation links, with a monthly workflow.
- **Compliance guide**: `/guides/ai-image-disclosure` covering Google Merchant Center metadata, Amazon's synthetic-performer tag and the EU AI Act.
- **Blob-backed gallery storage** with thumbnails, lazy object URLs and legacy data-URL fallback.
- **Shared rate limiting** via Upstash Redis with an in-memory fallback.
- **Accessible confirmation dialogs**, toast live regions, gallery bulk export/delete and pagination.
- **Lighthouse budgets** and Playwright axe accessibility scans in CI.

### Changed

- Uploads are validated by magic bytes (PNG, JPEG, WebP only), with a 40 MB per-request cap.
- Long generations are capped per request with a deadline and partial results.
- Gallery keeps the newest 50 images and reports storage quota failures and trims.
- Model pages render full capability lists and official sources from the registry.
- Upgraded Next.js to 16.5.1; added ESLint, Dependabot and CI checks (audit, lint, typecheck, tests, build, E2E, Lighthouse).

### Fixed

- Hydration-safe theme toggle and studio preferences (no effects setting state on mount).
- Preview modal keyboard shortcuts (Escape, D) and dialog semantics.
- Provider listing pages and docs no longer rely on stale hand-copied capability data.

### Security

- BYOK cookie size guard with clear errors instead of silently dropped keys.
- SSRF-safe provider image downloads and endpoint host allow-lists.
- Key testing for Gemini, OpenAI and xAI; rejected keys are flagged after a 401/403.
