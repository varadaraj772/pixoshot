# Deploying Pixoshot

Pixoshot is a single Next.js app with no database and no accounts. You can host it on Vercel, in a container, or on any Node server. The only mandatory secret is `BYOK_COOKIE_SECRET`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `BYOK_COOKIE_SECRET` | Yes in production | Encrypts the httpOnly cookie that holds user API keys (AES-256-GCM). Generate with `openssl rand -base64 32`. Without it, key saving throws in production. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public origin used for canonical URLs, sitemap, feeds and social images. |
| `TRUST_PROXY` | Behind a proxy | Set to `true` so rate limiting reads the first `X-Forwarded-For` hop. Vercel is detected automatically. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Multi-instance | Uses Upstash Redis for shared rate-limit counters. Without them the limiter is per process. |
| `MAX_UPLOAD_BYTES` | Optional | Per-file upload cap. Default 20 MB. |
| `MAX_REQUEST_BYTES` | Optional | Whole multipart request cap. Default 40 MB. |
| `ALLOW_SERVER_FALLBACK_KEYS` | Optional | Set `true` to let the server use its own provider keys when a visitor has not added one. |
| `GOOGLE_AI_API_KEY`, `OPENAI_API_KEY`, `BFL_API_KEY`, ... | Optional | Server fallback keys, used only when fallback is enabled. See `.env.example`. |
| `PROMPT_IMPROVE_MODEL` | Optional | Gemini text model used by "Polish prompt". Default `gemini-3.8-flash`. |
| `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_SENTRY_DSN` | Optional | Client analytics and error reporting. Disabled when unset. |

## Vercel

1. Import the repository and framework preset **Next.js**.
2. Add `BYOK_COOKIE_SECRET` and `NEXT_PUBLIC_SITE_URL` in **Settings → Environment Variables** for Production and Preview.
3. Optional: add Upstash from the Vercel Marketplace. It sets `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` automatically.
4. Deploy. API routes run on the Node.js runtime (`export const runtime = 'nodejs'`) because uploads are processed with `sharp`.

## Docker / self-hosted Node

Build the image with the public site URL baked in:

```dockerfile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
EXPOSE 3000
CMD ["npm", "run", "start"]
```

```bash
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://pixoshot.example -t pixoshot .
docker run -p 3000:3000 \
  -e BYOK_COOKIE_SECRET="$(openssl rand -base64 32)" \
  -e NEXT_PUBLIC_SITE_URL=https://pixoshot.example \
  -e TRUST_PROXY=true \
  -e UPSTASH_REDIS_REST_URL=... \
  -e UPSTASH_REDIS_REST_TOKEN=... \
  pixoshot
```

Put HTTPS in front (Caddy, nginx, or a cloud load balancer). Keep `TRUST_PROXY=true` only when that proxy overwrites or appends `X-Forwarded-For`; otherwise an attacker can spoof the header and dodge rate limits.

## Shared rate limiting

The default limiter is in process memory. That is fine for a single instance, but on Vercel or a multi-replica deployment each instance keeps its own counters. To share them:

1. Create a Redis database at [console.upstash.com](https://console.upstash.com) (or the Vercel Marketplace).
2. Copy the REST URL and token into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. Redeploy. Limits use a sliding window per key; a Redis outage falls back to memory instead of failing requests.

## API keys and cookies

- User keys live in one encrypted cookie (`pixoshot_byok`). Browsers drop cookies over roughly 4 KB, so saving fails with a clear message when all keys together would not fit. Remove providers you no longer use.
- Settings has **Test key** for providers with a documented free check (Gemini, OpenAI and xAI). Other keys are saved and validated on first use; a 401/403 marks the provider as rejected.
- If `ALLOW_SERVER_FALLBACK_KEYS=true`, any visitor can spend the server keys on supported routes. Keep the rate limits enabled and consider putting auth in front if the deployment is public.

## Operations checklist

- [ ] `npm run audit`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `CI=1 npm run test:e2e`, `npm run lighthouse` and `npm run verify:sources` pass.
- [ ] `BYOK_COOKIE_SECRET` is set and unique per environment.
- [ ] Provider model-list secrets (`GOOGLE_AI_API_KEY`, `OPENAI_API_KEY`, `XAI_API_KEY`) are set if you want the daily availability sync. See [PROVIDER_UPDATES.md](PROVIDER_UPDATES.md).
- [ ] `NEXT_PUBLIC_SITE_URL` matches the real origin (canonical URLs, sitemap, OG images).
- [ ] `TRUST_PROXY` matches the proxy setup.
- [ ] Upstash is configured if more than one instance serves traffic.
- [ ] Run one live generation per provider family you expose. `npm run smoke:live` does this with your env keys; see [LIVE_SMOKE.md](LIVE_SMOKE.md). Mocked tests cannot catch provider schema drift.
- [ ] Confirm the "checked" dates in `src/app/content/providerCatalog.ts` before a public release.
- [ ] Visit `/generate`, `/gallery`, `/settings` and confirm the strict CSP does not block scripts.
- [ ] Check `NEXT_PUBLIC_SITE_URL/robots.txt` and `/sitemap.xml`.
