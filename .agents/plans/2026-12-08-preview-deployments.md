# Preview deployments: test sign-in and their own database

**Status:** Implemented — awaiting review

Related: `2026-11-08-dev-auth-impersonation.md` (the `IMPERSONATE_USER` switch this builds on).

## Problem

1. **Sign-in fails on Preview.** Every Vercel preview has its own host
   (`maison-git-<branch>-….vercel.app`). Google only redirects to callback URLs
   registered in Google Cloud, and those cannot be wildcards, so OAuth on a
   preview always ends in `redirect_uri_mismatch`.
2. **Preview uses the production database.** The Neon integration exposes one
   `DATABASE_URL` to Production, Preview, and Development. A preview build with
   a half-finished feature reads and writes real client data, and a schema
   change on a branch has nowhere safe to be applied.

## Desired outcome

- Opening a preview URL lands straight in the app as a fixed test account. No
  Google round trip.
- A preview can only ever connect to a database that was deliberately labelled
  as the preview database. Misconfiguration fails the build instead of falling
  back to production.
- Preview builds keep that database's schema current, so a branch with a new
  migration still works.
- Production and local development behave exactly as before.

## Approach

1. **One deployment flag.** `lib/deployment.ts` exports `isPreviewDeployment()`
   (`VERCEL_ENV === 'preview'`). It has no imports, so `proxy.ts`,
   `drizzle.config.ts`, and the build script can all use it.

2. **Preview reads only `PREVIEW_DATABASE_URL`.** `lib/db/url.ts` exports
   `databaseUrl()`: on Preview it returns `PREVIEW_DATABASE_URL` and throws if
   it is missing; elsewhere it returns `DATABASE_URL`. It never falls back, so
   the production `DATABASE_URL` that the Neon integration still injects into
   Preview is ignored. Both `lib/db/client.ts` and `drizzle.config.ts` use it.

3. **Preview builds migrate their database.** `pnpm build` runs
   `scripts/migrate-preview.mjs` before `next build`. The script does nothing
   unless `VERCEL_ENV=preview`; on Preview it runs `drizzle-kit migrate`, which
   resolves its URL through `databaseUrl()`, so it can only touch the preview
   database.

4. **Preview signs in as a test account.** `devImpersonationUserId()` already
   powers the local `IMPERSONATE_USER` bypass end to end (proxy gate, session
   facade, read-only admin page). On Preview it now returns
   `IMPERSONATE_USER` if set, else the fixed `PREVIEW_USER_ID`. Production
   still ignores the switch. `getDevImpersonationSession()` creates the preview
   test account (`preview@maison.test`, admin role) the first time it is
   missing, and only on Preview, which by step 2 can only be the preview
   database.

5. **Copy.** The admin page explains impersonation is off because the
   environment signs in as a fixed account, without naming the local variable.

## Alternatives considered

**Better Auth's `oAuthProxy` plugin** routes a preview's OAuth through the
production callback and hands the session back. Rejected: it needs the preview
and production to share a database (the session is created by production), so
it conflicts directly with the second goal, and it still requires a real Google
account on every preview.

**A Neon branch per preview deployment** (the integration's "preview
branching"). Rejected as the default: each branch is a copy of production, so
real client data would sit behind every preview URL, and the free plan caps the
number of branches. A single long-lived preview database holds test data only.
The code works unchanged with branching if it is ever wanted: point
`PREVIEW_DATABASE_URL` at the branch URL.

**Keep `DATABASE_URL` and scope it per environment in Vercel.** Rejected as the
only safeguard: the Neon integration owns that variable and re-targets it to
Preview, so one integration change would silently put previews back on
production. A separately named variable makes the safety a code property.

## Files affected

- `lib/deployment.ts` (new)
- `lib/db/url.ts` (new)
- `lib/db/client.ts`
- `drizzle.config.ts`
- `scripts/migrate-preview.mjs` (new)
- `package.json` (`build`)
- `lib/auth/dev-mode.ts`
- `lib/auth/dev-impersonation.ts`
- `app/(app)/admin/page.tsx`, `components/features/admin/AdminUsers.tsx` (copy)
- `AGENTS.md`

## Configuration (Vercel and Neon, done by hand)

1. Create the preview database: a Neon branch named `preview` (or a separate
   Neon database). If created as a branch of production, delete its copied
   rows or create it empty (Neon "schema only" branch).
2. Vercel → Project → Settings → Environment Variables: add
   `PREVIEW_DATABASE_URL` (Preview only, Sensitive) with that database's pooled
   URL.
3. Keep Vercel Deployment Protection on for Preview (the default "Standard
   Protection"), because anyone who can open a preview is signed in.
4. Optional: a second Blob store whose `BLOB_READ_WRITE_TOKEN` targets Preview
   only, so preview invoice PDFs stay out of the production store.

## Acceptance criteria

- Preview build without `PREVIEW_DATABASE_URL` fails with a message naming it.
- Preview build with it applies migrations to that database, and the preview
  opens on `/projects` as "Preview tester" with no Google prompt.
- Production deploy: unchanged (Google sign-in, `DATABASE_URL`, no migration).
- Local `pnpm dev` / `pnpm db:migrate`: unchanged.
- `npx tsc --noEmit` and `pnpm build` pass.

## Risks and open questions

- **Anyone who can open a preview is signed in** as the test account. Vercel
  Deployment Protection is the gate; with it off, preview data is public. It is
  only test data, but it should stay that way.
- **Shared preview schema.** Every preview build migrates the same database.
  Two branches with conflicting migrations will fight; reset the preview
  database if that happens.
- `vercel env pull` for Development still gets the production `DATABASE_URL`
  from the Neon integration. Local `.env.local` should point at a local
  database, as `AGENTS.md` describes.
