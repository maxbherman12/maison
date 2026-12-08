# Product monitoring: clicks, sessions, performance, errors

**Status:** Draft for review

## Problem

Maison is about to get its first one or two real users. The goal is to learn how they actually use it (which buttons they press, which flows they finish or give up on, where they get confused) and how well it performs for them (page speed, slow server actions, errors), so the next round of work comes from evidence. It must cost nothing.

### What exists today

- `app/layout.tsx` mounts `<Analytics />` from `@vercel/analytics` in production. On the Hobby plan that records **page views only**: no clicks or custom events (Pro only), no sessions, no performance data.
- No Speed Insights, no Web Vitals reporting, no error tracking.
- `runAction` (`lib/actions/run-action.ts`) `console.error`s unexpected failures. Those show up only in Vercel runtime logs, which Hobby keeps for a short time, and nothing alerts on them.
- `app/(app)/error.tsx` catches render errors and reports them nowhere.

So today we can see that someone opened `/projects`, but not what they did there.

## Proposed approach: PostHog Cloud (free tier) as the single tool

PostHog's free tier (no credit card): 1M events/month, 5,000 session replays/month, error tracking, one project, one year of retention. Two users will use a tiny fraction of that. Once the free allowance is used up, collection stops; nothing is billed unless a card is added and billing limits are raised.

One SDK covers everything asked for:

| Need | PostHog feature |
| --- | --- |
| What gets clicked | **Autocapture**: every click, form submit and route change, with no per-button code. **Heatmaps** and the **toolbar** draw clicks over the live page. |
| How they use it | **Session replay**: watch a real session. **Funnels** and **paths**, e.g. "opened Add → saved an item" or "opened invoice composer → generated". |
| Performance | **Web Vitals** (LCP, INP, CLS, FCP) per route from real devices; network timings inside each replay; server action duration as a custom event (below). |
| Errors | **Exception autocapture** in the browser, plus `captureException` from `runAction` and the error boundary. |

### 1. Browser SDK

- Add `posthog-js`.
- Initialise in `instrumentation-client.ts` at the repo root, the Next.js hook that runs before the app hydrates (check the Next 16 guide in `node_modules/next/dist/docs/` before writing it). It is a no-op when `NEXT_PUBLIC_POSTHOG_KEY` is unset, so local dev and worktrees send nothing by default.
- Settings:
  - `api_host: '/ingest'` (see the reverse proxy, step 3)
  - `capture_pageview: 'history_change'`, so App Router navigations count as page views
  - `autocapture: true`, `capture_performance: { web_vitals: true }`, `capture_exceptions: true`
  - `person_profiles: 'identified_only'`
  - Session replay with `maskAllInputs: true` and `maskTextSelector: '[data-private]'` (see Privacy)

### 2. Identify the person, but not during impersonation

- A small client component, `components/features/analytics/AnalyticsIdentity.tsx`, rendered inside `SessionProvider` in `app/(app)/layout.tsx`. It calls `posthog.identify(userId, { name, email })` so replays and funnels are per person.
- That needs the user id, so `SessionProvider` gains `id`. It is the account's own id, already known to that browser.
- While impersonating, it calls `posthog.opt_out_capturing()`, so admin sessions never pollute the users' data. The same goes for the dev `IMPERSONATE_USER` bypass, where the key is normally unset anyway.
- `posthog.reset()` on sign-out, so a shared device does not merge two people.

### 3. Reverse proxy through our own domain

Ad blockers drop requests to `*.posthog.com`, which would silently lose data from exactly the users we care about. Add rewrites in `next.config.mjs`:

```
/ingest/static/:path* → https://us-assets.i.posthog.com/static/:path*
/ingest/:path*        → https://us.i.posthog.com/:path*
```

and `skipTrailingSlashRedirect: true`. `/ingest` is not in the `proxy.ts` matcher, so the auth gate does not touch it. (Use the `eu.` hosts if the project is created in the EU region.)

### 4. Name the actions that matter (light touch)

Autocapture covers clicks, but generic `<button>` text such as "Save" is ambiguous across flows. Two small additions:

- **Stable names on key controls:** `data-ph-capture-attribute-action="generate-invoice"` and similar on roughly ten buttons: save hours / furniture / charge, generate invoice, email invoice, mark sent, mark paid, archive, restore, open guide. Autocapture records the attribute, so no tracking code is needed.
- **Server actions:** give `runAction` a name (`runAction('invoice.generate', work)`) and capture one server-side event per call with `posthog-node`: `{ action, ok, durationMs, error? }` for the signed-in owner id. Unexpected failures also go to `captureException`. This shows the slow paths, such as PDF generation, and failures the user never reported. Flush with `after()` from `next/server`, so the response is never delayed. Server code reads a non-public `POSTHOG_KEY`, kept in `lib/analytics/server.ts` (`import 'server-only'`), so no service or domain layer depends on it.

### 5. Error boundary

`app/(app)/error.tsx` calls `posthog.captureException(error)` in its existing effect, or adds one if it has none.

### 6. Vercel Analytics

Remove `@vercel/analytics`, because PostHog's page views supersede it and one source of truth is simpler. Optionally add **Vercel Speed Insights**, which is also free on Hobby, if a Vercel-native Core Web Vitals score is wanted alongside the PostHog numbers. It is not required.

## Privacy

This app holds client names, contact details and money, and replays record the screen.

- `maskAllInputs: true` covers every field.
- Rendered client names, emails, phone numbers and amounts are not inputs. Mark their containers with `data-private`, so replays show blocks instead of text: the project header, list rows, the invoice document and the earnings figures. Click, path and timing data are unaffected.
- The invoice PDF route is a file download and is never recorded.
- Tell the users their sessions are recorded to improve the app. With one or two known users a sentence in person is enough. A settings toggle that calls `opt_out_capturing()` can follow if the app grows.
- Never send `pathname`, blob URLs or invoice contents as event properties.

## Alternatives considered

1. **Vercel Web Analytics custom events + Speed Insights.** This is already half installed, but custom events need Pro (paid), and there is no session replay, no funnels and no click heatmaps. Rejected: it cannot answer "what are they clicking".
2. **Home-grown event table in Postgres** (an `events` table, a `track()` action, an admin page). Free and fully private, but we would be building analytics instead of the product: no replay, no heatmaps, and every chart hand-built. Rejected for now. It is the fallback if the PostHog terms change.
3. **Sentry (free Developer plan) + Microsoft Clarity (free replay/heatmaps).** Both are free and good at their jobs, but that means two vendors, two SDKs and two dashboards for a two-user app, and Clarity's masking and identity controls are coarser. Rejected in favour of one tool. Sentry stays a good add-on if error volume ever outgrows PostHog's error tracking.
4. **Self-hosted Umami / Plausible / PostHog.** Free software, but it needs a server and database that cost money and upkeep. Rejected because of the free requirement.

## Files affected

- `package.json`: add `posthog-js` and `posthog-node`; remove `@vercel/analytics`
- `instrumentation-client.ts` (new)
- `next.config.mjs`: `/ingest` rewrites
- `lib/analytics/server.ts` (new): server PostHog client and `captureServer` helper
- `lib/actions/run-action.ts` plus every `lib/actions/*.ts`: add action names, timing and capture
- `lib/auth/session-provider.tsx` and `app/(app)/layout.tsx`: pass `id`, render `AnalyticsIdentity`
- `components/features/analytics/AnalyticsIdentity.tsx` (new)
- `app/(app)/error.tsx`: `captureException`
- `app/layout.tsx`: drop `<Analytics />`
- About ten feature components: `data-ph-capture-attribute-action` on key buttons, `data-private` on sensitive text
- `AGENTS.md`: a short "Monitoring" section (env vars, masking rule, naming convention for new buttons and actions)

Env: `NEXT_PUBLIC_POSTHOG_KEY` and `POSTHOG_KEY` (the same project key; PostHog's project key is public by design), set in Vercel Production only. Preview stays unset unless wanted.

## Acceptance criteria / verification

- `npx tsc --noEmit` and `pnpm build` pass.
- With the key set locally, the PostHog "Activity" view shows page views on navigation, autocaptured clicks carrying the `action` attribute, `$web_vitals` events, and `server_action` events with `durationMs`.
- A replay shows masked inputs and masked client names and amounts.
- Requests go to `/ingest/...` on our own origin (Network tab), and still arrive with an ad blocker on.
- While impersonating from `/admin`, no events are sent.
- With no key set, nothing is sent and nothing errors.

## Open questions

1. US or EU PostHog region?
2. Remove Vercel Analytics, or keep it in parallel for a while?
3. Is session replay of these users acceptable as described (masked), or should replay stay off and only clicks, paths and vitals be recorded?
