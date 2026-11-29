# "How Maison works" guide: first-run walkthrough + Help

**Status:** Approved

## Context
A new designer signs in to an empty client list and nothing explains how the app fits together: clients, then hours, charges, and furniture, then invoices, then earnings. We want a short guide that opens by itself the first time someone signs in, and that they can reopen at any time.

Decisions you've made:
- The guide is a **step-by-step walkthrough dialog**, not a spotlight tour. A spotlight tour needs buttons that a new account doesn't have yet.
- It opens automatically **only for accounts created after this ships**. The migration marks existing accounts as having seen it, and they can still open it from Help.

## Approach

### 1. Data: `account_settings.guide_seen_at`
- `lib/db/schema.ts`: add `guideSeenAt: timestamptz('guide_seen_at')` (nullable) to `accountSettings`.
- `pnpm db:generate` gives `0007_*.sql`. I'll add a backfill to the end of that file so every existing user is marked as having seen the guide:
  ```sql
  INSERT INTO "account_settings" ("owner_id", "guide_seen_at")
  SELECT "id", now() FROM "users"
  ON CONFLICT ("owner_id") DO UPDATE SET "guide_seen_at" = EXCLUDED."guide_seen_at";
  ```
  The new rows only hold column defaults, which match `DEFAULT_SETTINGS`, so nothing visible changes.
- Keep it out of the business-settings shape:
  - Add `guideSeenAt` to the excluded columns in `SettingsService` (`publicColumns`).
  - Omit it from `AccountSettings` in `lib/domain/types.ts`.
  - `SettingsForm` and `DEFAULT_SETTINGS` then stay unchanged.

### 2. Service + action
- `lib/services/settings.ts`:
  - `hasSeenGuide(): Promise<boolean>` returns true when the row exists and `guide_seen_at` is set.
  - `markGuideSeen(): Promise<void>` upserts `guideSeenAt: new Date()`. It reuses the `setInvoiceStyle` upsert pattern and only writes when the column is still null, so the first timestamp sticks.
- `lib/actions/settings.ts`: `markGuideSeen()` → `runAction(({ settings }) => settings.markGuideSeen())`. It takes no input, so there's no validator.

### 3. Layout wiring: `app/(app)/layout.tsx`
- Compute `showGuide = !isImpersonating && !(await getServices()).settings.hasSeenGuide()`. `getSession` is memoised, so this adds no extra auth work. An admin who is impersonating never triggers the guide and never marks it seen for the user.
- Wrap the children in `<GuideProvider initialOpen={showGuide}>` inside `SessionProvider`.

### 4. Client: `components/features/guide/`
- **`guide-steps.tsx`**: an ordered `GUIDE_STEPS` array of `{ id, title, body, Illustration }`. To add a step, add an entry. Five steps:
  1. **Your clients.** Each project is a client with its own paint colour. Start with *New project*.
  2. **Log time and charges.** *Log* records hours at the project's rate, or a flat charge.
  3. **Track furniture.** Record trade price, markup, and client price, and follow each piece's status. Use *Exclude trade price* when the client paid the vendor directly.
  4. **Invoice.** Pick pending items, generate the PDF, *Email invoice*, then *Mark sent* and later *Mark paid*. Invoiced items are locked.
  5. **Earnings and settings.** Earnings shows money received by month and by client. Settings holds your business details, invoice style, and payment terms.

  Each `Illustration` is a small static, `aria-hidden` mock built from real tokens: the `PAINTS` swatch rows like `ClientList`, `text-amount` figures, and `formatMoney` from `lib/domain/money.ts`. It uses no data and no images, it stays square-cornered, and its colours are limited to ink and paint.
- **`GuideProvider.tsx`** (`'use client'`):
  - Context `{ openGuide(): void }` plus a `useGuide()` hook, which throws outside the provider like `useClientSession`.
  - State: `open` starts at `initialOpen`. `autoOpened` is a ref set when `initialOpen` was true.
  - On close, if it auto-opened, call `markGuideSeen` once through `useAction()` (`lib/actions/use-action.ts`). Fire and forget: if the call fails, the guide just shows again next time.
  - Render `<Guide onClose>` only while `open`. Sheets in this app are mounted to open them.
- **`Guide.tsx`**:
  - Built on the existing `Sheet` (`components/ui/sheet.tsx`): a bottom sheet on phones and a centred dialog on desktop. Base UI provides the focus trap and Escape handling.
  - The eyebrow reads `How Maison works · 2 of 5`; the title is the step title; the body is the illustration plus copy.
  - Footer: step dots, plus *Back* / *Next*. The last step shows *Add a project* (a link to `/projects/new` that also closes the guide) and *Done*.
  - Left and right arrow keys move between steps.
  - The current step is local `useState(0)`, so reopening starts at step 1.
  - The core content has to fit a phone screen without scrolling, so each step body stays at 2–3 lines.

### 5. Entry points ("click it to get help at any time")
- `components/features/auth/AccountMenu.tsx`: a new **How Maison works** item with the `CircleHelp` icon, placed above Settings. It calls `openGuide()`. The menu is in the header on every desktop page and on the phone's main pages.
- `components/features/projects/ClientList.tsx`: the empty state gains a "See how Maison works" text button. That's where a new user who skipped the guide will look first.

### 6. Docs
- `AGENTS.md`:
  - Add a short **Guide** note covering where the steps live, when the guide opens, `guide_seen_at`, and that impersonation is skipped.
  - Mention `guide_seen_at` under the `account_settings` data-layer bullet.
- Write the plan to `.agents/plans/2026-11-28-onboarding-guide.md` on the feature branch, using the usual "Plan …" commit.

## Alternative considered
- **`localStorage` flag.** Rejected. It's per device, so a designer would see the guide again on their phone after seeing it on desktop, and again after clearing storage. That doesn't match "the first time they sign in".
- **A column on `users`.** Rejected. `auth-schema.ts` is generated by Better Auth, so a regeneration would drop the column, and Better Auth would need `additionalFields` to read it. `account_settings` already has an owner-scoped service with an upsert.
- **A spotlight tour.** Rejected (your choice). A new account has nothing to point at, and coach marks break when layouts change.

## Files
- Modify:
  - `lib/db/schema.ts`
  - new migration `lib/db/migrations/0007_*.sql` and its meta
  - `lib/domain/types.ts`
  - `lib/services/settings.ts`
  - `lib/actions/settings.ts`
  - `app/(app)/layout.tsx`
  - `components/features/auth/AccountMenu.tsx`
  - `components/features/projects/ClientList.tsx`
  - `AGENTS.md`
- New:
  - `components/features/guide/{GuideProvider.tsx,Guide.tsx,guide-steps.tsx}`
  - `.agents/plans/2026-11-28-onboarding-guide.md`

## Workflow
1. `treehouse get --lease --json -b onboarding-guide`, `cd` into it, then `pnpm install`.
2. Commit the plan, then implement.
3. Review with you using `git diff main...HEAD`.
4. Merge only after your explicit approval, then `treehouse return` and `git branch -d`.

## Verification
- `npx tsc --noEmit` and `pnpm build`.
- `pnpm db:migrate` on the local DB, then `select owner_id, guide_seen_at from account_settings;`: every existing user has a timestamp.
- New-user path: set `guide_seen_at = null` for a test user, then run `pnpm dev` with `IMPERSONATE_USER=<uuid>`.
  - The guide opens on `/projects`, and steps, dots, arrow keys, and Escape all work.
  - Closing it sets `guide_seen_at`, and a reload doesn't reopen it.
- Help path: Account menu → How Maison works reopens it at step 1 without changing `guide_seen_at`. Do the same from the empty-state link.
- Admin impersonation from `/admin` with a user who hasn't seen the guide: it doesn't auto-open and the flag stays null.
- Phone width (390px) in Chrome: every step fits without scrolling, and the sheet sits above the bottom nav.
