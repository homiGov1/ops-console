# homiGo Ops Console

Internal web console for homiGo ops: register societies and their secretaries, review worker KYC, assign
escalated bookings, handle disputes / SOS / change requests, and look up anything the three apps create.

Next.js (App Router) + shadcn/ui (Base UI) + TanStack Query/Table. All data comes from the homiGo API
(`../api`, routes under `/v1/admin`); the browser never talks to Supabase directly.

## Run locally

```bash
# 1. API (in ../api), with the secret key in api/.env
npm run dev

# 2. First admin (once): email + password sign-in, no SMS needed
cd ../api && npm run admin:create -- --email you@homigo.in --name "Your Name" --role super_admin --password '<10+ chars>'

# 3. Console
cp .env.example .env.local   # HOMIGO_API_URL=http://localhost:4000
npm install
npm run dev                  # http://localhost:3000
```

More admins: Settings → Admin users (super admins only).

## How it fits together

- `src/app/login/actions.ts` signs in through `POST /v1/auth/admin-login` and keeps the tokens in httpOnly cookies.
- `src/proxy.ts` sends anyone without a session to `/login`.
- `src/app/api/v1/[...path]/route.ts` forwards `/api/v1/*` to the API with the admin's token and refreshes it.
- `src/lib/api/client.ts` is the typed client (`openapi-fetch`); regenerate types after API changes with `npm run gen:api`.

## Deploy (Vercel)

| Branch | Talks to |
|---|---|
| `develop` | the development API on Railway |
| `staging` | the staging API on Railway |
| `main` | not built yet: there is no production API |

Each branch gets its own URL. `HOMIGO_API_URL` is set per branch in the Vercel project. This repository is
public, so never commit keys, real customer data or internal URLs.

Work flows feature branch → `develop` → `staging` → pull request to `main`.

## Roles

| Role | Can |
|---|---|
| `super_admin` | Everything, plus plans, service areas, app settings and admin users |
| `ops` | Societies, secretaries, residents, bookings, workers & KYC, transactions (read-only), support |

Every change is written to `admin_audit_log` (Settings → Activity log, and each society/worker's Activity tab).
