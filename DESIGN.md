# DESIGN.md - Pixoshot Frontend Architecture & UI Contract

## 1. Project Identity & Mode

- **Project Name:** `Pixoshot`
- **Primary Mode:** `Persuade` (landing `/`, `/tools/amazon-image-checker`) & `Operate` (`/generate`, `/gallery`, `/settings`, `/signup`)
- **Target Audience & Context:** Amazon and Shopify e-commerce sellers converting raw product photos into marketplace-compliant listing images (`2000x2000` Amazon Main, `2048x2048` Shopify Hero, Lifestyle, Infographic).
- **Aesthetic Direction & Mood:** Crisp, neutral studio workspace (`#FAFAFA` canvas, `#FFFFFF` cards, `#09090B` ink, `1px` `#E4E4E7` borders) with `Geist` + `Geist Mono` typography.
- **Brand Palette Tokens (CSS Variables in `src/app/globals.css`):**
  - `--bg-canvas`: `#fafafa`
  - `--bg-surface`: `#ffffff`
  - `--bg-surface-elevated`: `#ffffff`
  - `--border-subtle`: `#e4e4e7`
  - `--border-strong`: `#d4d4d8`
  - `--text-primary`: `#09090b`
  - `--text-secondary`: `#3f3f46`
  - `--text-placeholder`: `#71717a`
  - `--accent-primary` & `--accent-primary-foreground`: `#18181b` / `#ffffff`
  - `--accent-secondary` & `--accent-highlight`: `#f4f4f5` / `#18181b`
  - `--state-required`: `#dc2626`
  - `--crud-create`: `#16a34a` (`emerald-600`)
  - `--crud-update`: `#ea580c` (`orange-600`)
  - `--crud-delete`: `#dc2626` (`red-600`)
  - `--state-success` / `--state-warning` / `--state-danger`: `#16a34a` / `#ea580c` / `#dc2626`

## 2. Reference Libraries

- **Icons:** `lucide-react` (already installed). Brand marks (`amazon.svg`, `shopify.svg`) live in `public/brands/` and render via `<img>` — zero inline `<svg>` in JSX.
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`). Confirm with user before installing any UI library.

## 2b. Marketing Exception

The public landing page (`/`) uses a dark, glass and gradient style: expressive type, a bento grid, a CSS-only marquee (disabled for `prefers-reduced-motion`) and no client JavaScript beyond the compare slider. App screens and content pages (studio, gallery, settings, checkers, guides, legal) use a dark theme: the `.theme-dark` class in `globals.css` re-points the zinc and slate scales, so existing neutral utility classes render dark. The palette tokens below describe the light values that those classes map from.

## 3. Non-Negotiable UI Rules

1. **4px Symmetry & Gutters:** Equal 4-sided padding (`p-4`, `p-6`, `p-8`), shared section gutters (`px-4 sm:px-6`), equal-height grid cards (`h-full`), zero trailing margins.
2. **Semantic Typography & Concise Copy:** `>= 14px` (`text-sm`) for body text, inputs, and buttons; `text-xs` strictly for captions/meta; standard hyphens (`-`) only (zero em-dashes `—`); zero filler copy.
3. **CRUD & Save Colors:** Green (`emerald-600`) for Create/Save/Export, Orange (`orange-600`) for Update/Polish, Red (`red-600`) for Delete/Clear.
4. **Hard Bans:** Zero inline `<svg>` in JSX, zero `Sparkles` icons, zero decorative pills/live dots, zero native `<input type="date">`, `>= 40px` (`min-h-10`) touch targets.
5. **Domain Card Anatomy:**
   - **Preset Cards:** Brand mark/icon + concise name (`Amazon Main`, `Shopify Hero`, `Lifestyle`, `Infographic`, `Studio`).
   - **Result Cards:** Fixed `1:1` / `4:3` preview, resolution/format meta, direct download/preview/delete actions.
