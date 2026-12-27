# CoDraft on Cloudflare Workers

Use Node 22.12+ on the Node 22 line, or Node 24+. Install with `npm ci`.
For local verification, export the public build values against a loopback
Supabase fixture and put fake runtime settings in ignored `.dev.vars`.
Run `npm run build:cf` then `npm run preview:cf` for local workerd.
The Cloudflare Vite plugin copies local variables into the preview build
directory. Use a clean build directory without local variables for a release.

For an authorised release, supply the environment below, rebuild, then run
`npm run deploy:cf` from the project root. It uses the generated
`dist/server/wrangler.json`. The Worker is `codraft` and has only a
workers.dev endpoint, with indexing disabled on that hostname. There are no
active or intended schedules in this checkout. To roll back, keep or restore
the existing Vercel production deployment. The Vercel entry point is still
`npm run build` (`next build`), and `npm start` previews its output. If
necessary, restore the previous known-good Vercel deployment while investigating.

## Environment names

| Scope | Names |
| --- | --- |
| Public at build time | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL` (optional, defaults to browser origin) |
| Reserved public setting | `NEXT_PUBLIC_APP_NAME` (example only, unused) |
| Private runtime settings | `ADMIN_USER_ID` (preferred) or `ADMIN_EMAIL`. Optional. With neither set, the default address in `lib/admin.ts` applies, as it does in production today. |
| Runtime secrets | `SUPABASE_SERVICE_ROLE_KEY` (admin stats), `OPENROUTER_API_KEY` (AI tidy), `CRON_SECRET` (required to dispatch any future schedule) |
| Optional Node Redis | `KV_REST_API_URL` and secret `KV_REST_API_TOKEN`. Both are required to enable the existing limiter. Workers ignores them. |
| Platform and tooling | `APP_PLATFORM` (Worker var from Wrangler), `VERCEL` (provided by Vercel), `NODE_ENV` (framework), `WRANGLER_WRITE_LOGS`, `MINIFLARE_REGISTRY_PATH` (local tooling defaults), `CLOUDFLARE_API_TOKEN` (deployment credential) |

Give Workers runtime secrets as secret bindings. Local credentials may be
provided via ignored Worker variables files. Keep the public Supabase URL
pointing to the deployment's intended service at build time. The standalone
database migration utility also uses `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USER`, `DB_PASSWORD` (secret), `SUPABASE_URL`, `DRY_RUN`,
and `SKIP_AUTH`. They are not Worker settings.

## Runtime behavior

- The app uses ordinary browser images, CSS and SVG, with no `next/image`
  call sites. Workers uses unoptimized delivery if a call site is added, so
  no Images resource or transformation billing is needed. Large originals
  can increase asset transfer and browser load. Vercel keeps its image config.
- Dashboard and admin GET handlers are explicitly dynamic with
  `revalidate = 0`. There is no positive ISR interval or `unstable_cache`
  usage. The Worker makes vinext's generated `s-maxage` responses, redirects
  and cookie updates private and non-storable because app routing depends on
  authentication. Hashed assets retain immutable caching on both targets.
- The Worker passes the execution context to vinext so its background work
  can extend the request lifetime. The app has no `after()` or custom
  `waitUntil` tasks and performs no runtime filesystem reads.
- No additional Cloudflare resources are required. A future optional
  Workers Rate Limiting binding could limit an explicitly selected route by
  account or trusted `cf-connecting-ip`. The current unused limiter is a no-op
  without Redis, matching current production configuration.
- Isolates can be reused and evicted. Keep request state local and never rely
  on module state for durable data. Admin stats fans out queries, aggregates
  rows in memory and returns large lists. Measure it against the 128 MB
  memory and 30-second default CPU budgets with realistic data before cutover.
  Server bundle size and local route checks do not measure those budgets.
