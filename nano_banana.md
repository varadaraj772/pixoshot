# Pixoshot Nano Banana Roadmap

> **Launch note (Nov 2026):** Google Drive has been removed. The first launch focuses on
> Amazon-ready product image sets and a free image checker. See `LAUNCH.md`.
> Phase 3–4 features are deferred until there are paying users.

## Goal
Ship Nano Banana capabilities in small, testable increments so we can release continuously.

## Current Baseline (Already in App)
- Single-image upload and generation
- Template-based prompt generation
- Custom prompt and prompt-improve flow
- Gallery and Google Drive integration
- Daily quota for authenticated users

## Implementation Strategy
- Build one feature at a time
- Keep each phase deployable
- Add lightweight validation after every phase
- Avoid risky refactors until core features are stable

## Phase 1: Foundation Upgrades (Quick Wins)
Target: 2-3 days

### 1.1 Model Selector (Speed vs Quality)
Status: `Completed`

Scope
- Add model picker in UI:
  - `gemini-2.5-flash-image` (Fast)
  - `gemini-3.1-flash-image-preview` (Balanced)
  - `gemini-3-pro-image-preview` (Pro)
- Pass selected model to backend `/generate`
- Add backend allowlist validation for models

Acceptance Criteria
- User can select model before generating
- Backend rejects unknown model values
- Generated image metadata stores selected model

### 1.2 Real Aspect Ratio Support
Status: `Completed`

Scope
- Re-enable aspect ratio selector in UI
- Map UI values to model-supported ratios
- Validate ratio/model compatibility in backend

Acceptance Criteria
- Ratio selector visible and functional
- Invalid model+ratio combos return clear errors
- Saved metadata includes final ratio

### 1.3 Generation Presets (One-click)
Status: `Planned`

Scope
- Add preset chips (Marketplace, Story, Banner, Cinematic)
- Preset auto-fills model + ratio + quality defaults

Acceptance Criteria
- Selecting preset updates generation options immediately
- User can still override fields manually

## Phase 2: Editing Workflows (Core Product Value)
Target: 4-6 days

### 2.1 Regenerate From Existing Output
Status: `Planned`

Scope
- Add action in gallery: “Edit this image”
- Send selected generated image back as input to `/generate`
- Preserve iteration history (parent image id)

Acceptance Criteria
- Any generated image can be used as new source
- Iterations appear in chronological history

### 2.2 Follow-up Prompt Editing (Multi-turn)
Status: `Planned`

Scope
- Add “Refine this image” prompt input in preview modal
- Support conversational edits on current image
- Keep previous output as context

Acceptance Criteria
- User can apply multiple edits in sequence
- Each step produces a new version without replacing old one

### 2.3 Targeted Edit Mode (Mask-ready MVP)
Status: `Planned`

Scope
- Add UX toggle: `Global edit` vs `Area edit`
- Initial MVP uses textual region hints (no brush yet)
- Prepare payload structure for future brush masks

Acceptance Criteria
- User can specify region intent (example: "background only")
- Output aligns better with localized edit requests

## Phase 3: Commercial Creation Features
Target: 4-5 days

### 3.1 Logo Transfer / Brand Placement
Status: `Planned`

Scope
- Second upload input for logo/reference image
- Prompt mode: integrate logo naturally on product/ad scene

Acceptance Criteria
- User can upload logo + product and generate composed output
- Logo appears integrated (not detached overlay)

### 3.2 Ad Creative Generator
Status: `Planned`

Scope
- Structured fields: headline, subheadline, CTA, offer
- Template prompts for social ad compositions
- Generate 2-3 variants in one run

Acceptance Criteria
- User can generate text-rich ad creatives
- Variants differ in composition/layout while preserving message

### 3.3 Asset Pack Generator
Status: `Planned`

Scope
- Mode to generate icon/sticker/thumbnail sets
- Batch naming for exports

Acceptance Criteria
- User can generate a coherent mini-asset set from one prompt

## Phase 4: Brand System and Scale
Target: 5-7 days

### 4.1 Brand Profile Lock
Status: `Planned`

Scope
- Save reusable brand config (tone, colors, lighting style, text style)
- Apply profile defaults to future generations

Acceptance Criteria
- Brand profile can be created, edited, and reused
- Output consistency improves across sessions

### 4.2 Batch Export Matrix
Status: `Planned`

Scope
- One-click export across multiple aspect ratios
- Option: generate per ratio or crop policy

Acceptance Criteria
- User can request one prompt -> multiple ratio outputs
- Exported files are grouped per batch

### 4.3 Search-Grounded Campaign Mode (Optional)
Status: `Backlog`

Scope
- Add grounded generation mode for context-aware campaigns
- Use only where user explicitly enables it

Acceptance Criteria
- Campaign prompts can include current context (event/location/weather)

## Tech Tasks by Layer

### Backend
- Add request params: `model`, `mode`, `parent_image_id`, optional `reference_images`
- Add validation helpers for allowed model/ratio combinations
- Normalize response payload with generation metadata
- Add audit logs for generation config used

### Frontend
- Extend `advancedOptions` state with model and mode
- Re-enable and improve aspect ratio controls
- Add edit entry points in gallery + preview modal
- Add preset and profile UI

### Data
- Store model, ratio, parent image id, and mode with image records
- Add generation batch id for grouped exports

## Suggested Build Order (One by One)
1. Model selector
2. Aspect ratio support
3. Presets
4. Regenerate from output
5. Follow-up prompt editing
6. Logo transfer
7. Ad creative generator
8. Brand profiles

## Definition of Done (for each feature)
- Implemented in frontend + backend
- Basic validation and error handling included
- Manual test completed for happy path + one failure path
- No regression in existing generate flow

## Risks to Watch
- Model capability drift between preview models
- Latency/cost increase with Pro model defaults
- Prompt complexity causing inconsistent outputs
- Large image payload sizes impacting response time

## Next Step
Start with **Feature 1.1: Model Selector**.
