# Pixoshot Launch Checklist

The first launch is a focused product-image workflow:

> Upload a product photo → get an Amazon-ready main image, lifestyle image, or infographic → download a ZIP.

Google Drive and Supabase have been removed. Auth is Better Auth (email + password) with Postgres; images stay in the browser until downloaded.

## What is implemented

- Removed Google Drive endpoints, OAuth flow, Drive gallery, and Drive settings.
- Added marketplace post-processing in `backend/image_pipeline.py`:
  - Amazon main image: 2000×2000, pure white, ~85% product fill, JPEG under 10MB.
  - Infographic: 2000×2000 product + headline + bullets.
  - Uses Gemini for generation and classic Pillow cleanup (flood-fill near-white, crop, center). No background-removal model.
- Added `preset` support to `/generate`:
  - `amazon_main` (Gemini + white-background cleanup; first image free with signup credits)
  - `infographic` (Gemini + infographic layout)
  - `amazon_lifestyle`, `shopify_hero`, `studio` (Gemini)
- Added platform-ready ZIP export with `README.txt` and export filenames.
- Added a free browser-side Amazon image checker at `/tools/amazon-image-checker`.
- Simplified pricing to three prepaid packs (Starter / Growth / Agency), with INR/USD display.
- Added credits balance in the app header and a purchase flow in Pricing / Settings.
- Added **Restore purchase**: interrupted Razorpay checkouts are tracked in the browser and re-verified against Razorpay on the next visit. Safe against double-crediting (keyed by payment ID). Available in Settings and Pricing.
- Added **generation error UX**: clear, classified error messages with Try again / Buy credits / Sign in actions, plus a live progress overlay with elapsed time and an explicit "credits only used on success" note.
- **Auth migrated from Supabase to Better Auth + Postgres.** Email/password signup and
  sign-in on `/signup`, password recovery on `/forgot-password` and `/reset-password`,
  verification/reset emails via Nodemailer. No Google sign-in. The FastAPI backend validates
  Better Auth's signed session cookie against the shared Postgres `session` table.
- Added a `next`-aware signup flow and same-origin `/api/backend/*` proxy so the httpOnly
  session cookie is sent with every backend request.
- Added **checker → signup loop**: anonymous visitors are sent through `/signup` before entering the studio; the target preset is preserved after the redirect.
- Added **analytics + error tracking scaffolding**: PostHog and Sentry load only when their `NEXT_PUBLIC_*` env vars are set. Tracks the checker → signup → generate → pay funnel. No new npm dependencies.
- Fixed the custom-prompt crash (`template` being `None`).
- Added ownership checks for image favorite/delete and user-template update/delete.
- Updated landing, privacy, and terms copy to match local-first behavior.

## Environment variables

Backend (`backend/.env`):

```bash
GOOGLE_AI_API_KEY=...              # server key for paid generations
DATABASE_URL=postgresql://user:pass@localhost:5432/pixoshot
BETTER_AUTH_SECRET=...             # same value as the frontend
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
RAZORPAY_CURRENCY=INR              # or USD
DEFAULT_DEMO_CREDITS=3             # first Amazon main image
RAZORPAY_CREDITS_STARTER_AMOUNT=40
RAZORPAY_CREDITS_STARTER_PRICE_USD=9
RAZORPAY_CREDITS_STARTER_PRICE_INR=499
RAZORPAY_CREDITS_PRO_AMOUNT=100
RAZORPAY_CREDITS_PRO_PRICE_USD=19
RAZORPAY_CREDITS_PRO_PRICE_INR=1499
RAZORPAY_CREDITS_MAX_AMOUNT=250
RAZORPAY_CREDITS_MAX_PRICE_USD=39
RAZORPAY_CREDITS_MAX_PRICE_INR=2999
```

Frontend:

```bash
DATABASE_URL=postgresql://user:pass@localhost:5432/pixoshot
BETTER_AUTH_SECRET=...             # same value as the backend
BETTER_AUTH_URL=https://your-site.example.com
BACKEND_URL=http://localhost:8000 # backend origin for the /api/backend proxy
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM=no-reply@your-site.example.com
REQUIRE_EMAIL_VERIFICATION=false
NEXT_PUBLIC_API_BASE_URL=/api/backend

# Optional monitoring (leave unset to disable completely)
NEXT_PUBLIC_POSTHOG_KEY=phc_...
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
NEXT_PUBLIC_SENTRY_DSN=https://....ingest.sentry.io/...
```

Do not put API keys, emails, image data, or payment details into analytics events.
`Restore purchase` uses `POST /api/billing/razorpay/restore` with the order IDs the browser
created; the backend confirms each order with Razorpay and credits by payment ID so replaying
the request can never add credits twice.

## Run locally

```bash
# Backend
cd backend
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend
cd frontend
npm install
npm run dev
```

Open:

- `http://localhost:3000` — landing
- `http://localhost:3000/generate` — studio
- `http://localhost:3000/tools/amazon-image-checker` — free checker
- `http://localhost:3000/pricing` — credit packs

## Smoke test before publishing

1. Sign in with Google.
2. Upload a product photo with a plain background.
3. Choose **Amazon Main**. Generate. Confirm:
   - output is 2000×2000
   - background corners are white
   - product is centered and fills most of the frame
   - download filename ends in `_amazon_main.jpg`
4. Choose **Infographic**. Add headline/bullets. Generate. Confirm text is readable.
5. Choose **Lifestyle** with a custom prompt. Generate (requires credits or your own key).
6. Download one image and download all as ZIP. Confirm the ZIP has `README.txt`.
7. Buy a credit pack with Razorpay test keys, then verify credits appear in the header.
8. Clear the local gallery from Settings and confirm it empties.

## Security cleanup before publishing

- Old Supabase / Google OAuth credential JSON files were previously tracked and removed
  from the index. They may still exist locally and in git history; delete them locally and
  rotate any still-valid secrets if the repository was ever public or shared.
- Keep `.env` and all credential JSON files out of git.
- The old Google Drive OAuth client can now be deleted — all Drive code and its
  Python-only dependencies (`google-api-python-client`, `google-auth-oauthlib`,
  `google-auth-httplib2`) have been removed.
- Removed legacy files: `backend/google_drive_service.py`, `AppClient.jsx`,
  `GoogleDriveContext.jsx`, `TopBar.jsx`, `GoogleDriveCallback.jsx`, `Sidebar.jsx`,
  `PropertiesPanel.jsx`, `BottomStatusBar.jsx`, the old `/auth/google/callback`
  route, and the `GenerationModal` sign-in dialog.

## Deploy

- Frontend: Vercel (existing setup).
- Backend: any Python host that can run FastAPI and Pillow (Render/Fly/Railway). No background-removal model is required.
- Postgres: run `psql "$DATABASE_URL" -f backend/postgres_schema.sql` once before first launch.
  Both the Next.js app and FastAPI backend must use the same `DATABASE_URL` and
  `BETTER_AUTH_SECRET`.
- Razorpay: set webhook to `/api/billing/razorpay/webhook` and set `RAZORPAY_WEBHOOK_SECRET`.

## Remaining before public launch

- Set SMTP credentials and test signup + verification + password reset end to end.
- Set Razorpay live keys and the webhook secret; test one real payment.
- Replace the sample showcase images with 10–20 real before/after examples.
- Put the free checker link in the landing hero and seller communities.

## First 10 customers

Do not build more features until this works.

1. Pick one niche: skincare/beauty sellers on Amazon India is the recommended start.
2. Make 20 before/after samples from real listings.
3. Send 10–20 personalized samples/day. Use their actual product photo and link to their first free Amazon main image.
4. Post the free checker in seller communities (Reddit, Facebook/WhatsApp groups, LinkedIn).
5. Ask every user: “What would you pay for the full 5-image set?”
6. Track: signup → first generation → download → purchase → repeat.

## Deferred until after validation

- Cloud library on Cloudflare R2
- Shopify app / publish-to-store
- Brand kits
- Ad creatives and video
- Search-grounded campaigns
- Subscription billing
