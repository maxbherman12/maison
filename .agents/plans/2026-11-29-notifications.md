# Notifications: overdue invoices, aging unbilled work, daily email digest (#12)

**Status:** Approved

Issue: #12. Supersedes Phase 6 of [the product roadmap](2026-10-21-product-roadmap.md).

## Context

Nothing tells the designer when money is slipping: a client paying late, or work sitting unbilled for weeks. Issue #12 asks for alerts that are derived per account, shown in the app, and built so other delivery channels can plug in later. You chose to include the **email digest** in this feature.

Provider research (prioritising free options):
- **Vercel has no built-in notification or email service.** The Marketplace `messaging` category lists only **Resend** (free tier: 100 emails a day, 3,000 a month). Resend needs a verified domain, and DNS can't be edited on `*.vercel.app`, so it would only reach your own address.
- **Web push** needs no provider and is free, but iPhones only allow it once the app is on the Home Screen as a PWA. It stays a follow-up.
- **Chosen (revised 2026-12-14): Mailgun's free plan**, through its HTTP API. Its sandbox domain needs no domain of our own and no Gmail account, allows 100 emails a day, and delivers only to up to 5 authorized recipients, which covers every designer. Mail reads as from `Maison <maison@<sandbox domain>>`. Sandbox mail may land in spam at first; verifying a real domain in Mailgun later fixes that by env alone.
- Considered first: Gmail SMTP with an app password. Rejected because it needs a Gmail account for Maison (or an app password on a personal account, which can read all of its mail). The SMTP driver stays as an env-only fallback.
- **Scheduling:** a Vercel Schedule (beta, free on Hobby, daily, ±15 min jitter), as a **private `function` target** at 08:00 `America/New_York`.

Decisions already made: the digest goes to the account's **login email**; it runs at **8am Eastern**; and it uses Mailgun.

## Workflow

1. Get a worktree: `treehouse get --lease --json -b notifications`, then `pnpm install`.
2. Copy this plan to `.agents/plans/2026-11-29-notifications.md`, with **Status: Approved** and links to the roadmap and #12.
3. Implement, then `npx tsc --noEmit` and `pnpm build`.
4. Walk you through `git diff main...HEAD`. Merge only with your explicit approval.

## Rules (pure, in `lib/domain/notifications.ts`)

Each alert is `Notification = { key, kind: 'invoice-overdue' | 'unbilled', projectId, paint, title, detail, amountCents, href, since }`. One function, `buildNotifications({ overdue, unbilled, settings, now })`, sorts them by severity and then by age. The cron job reuses it unchanged.

1. **Overdue invoice.** The invoice is sent and unpaid, and `due_at < now`. This includes archived projects, because the money is still owed.
   - Text: "Invoice #12 for Kitchen remodel is 9 days overdue", with the amount.
   - Link: `/projects/[id]/invoices/[invoiceId]`.
   - Key: `invoice-overdue:<invoiceId>:<dueAt ISO>`. Re-sending sets a new `due_at`, so the alert comes back.
   - Marking paid removes the alert, because it's derived.
2. **Unbilled work aging.** The project is active (not archived) and has `outstanding > 0`.
   - Its age is `now − max(oldest pending item created_at, last invoice created_at)`, meaning how long billable work has waited since you last billed. The alert fires when that age is at least `unbilled_after_days`.
   - Text: "Kitchen remodel has $1,850 unbilled. Last invoice: Oct 2" (or "Never invoiced").
   - Link: `/projects/[id]/invoices/new`.
   - Key: `unbilled:<projectId>:<lastInvoiceId|never>`. Generating an invoice changes the key, which clears the alert and any dismissal of it.
3. Add a `daysBetween(a, b)` helper to `lib/domain/dates.ts`.

## Data (`lib/db/schema.ts`, migration `0009_notifications`)

- New columns on `account_settings`:
  - `overdue_alerts boolean not null default true`
  - `unbilled_alerts boolean not null default true`
  - `unbilled_after_days int not null default 30`, with a check that it's between 1 and 365
  - `email_digest boolean not null default true`
  - These flow into `AccountSettings`. Add them to `DEFAULT_SETTINGS` and `MAX_UNBILLED_DAYS` in `lib/domain/settings.ts`.
- `notification_dismissals(owner_id uuid → user cascade, key text, created_at)` with primary key `(owner_id, key)`.
- `notification_deliveries(owner_id, key, channel enum('email'), delivered_at)` with primary key `(owner_id, key, channel)`. This records what has already been emailed. Web push will add a `'push'` channel value and reuse it.

## Services

- **`lib/services/balances.ts`** (new): move the `outstandingCents`, `awaitingCents` and `overdueCents` SQL fragments out of `projects.ts` so they can be shared. `ProjectService` imports them, with no change in behaviour. Every column keeps its `qualified()` wrapper.
- **`lib/services/notifications.ts`**: `NotificationService(ownerId, settings: SettingsService)`.
  - `list()` runs two owner-scoped queries:
    - Overdue invoices joined to projects.
    - Active projects with `outstandingCents`, `oldestPendingAt` (min `created_at` across pending charges and furniture), and the last invoice's id and `created_at`. Each is a correlated subquery wrapped in `qualified()`.
  - It then calls `buildNotifications`, skips rules that are switched off, and filters out dismissed keys.
  - `dismiss(key)` upserts a dismissal row, ignoring conflicts.
  - `claimUndelivered(channel, keys)` inserts deliveries with `on conflict do nothing returning key`, which is safe under duplicate schedule runs. `releaseDeliveries(channel, keys)` deletes them again if sending fails.
- **`lib/services/index.ts`**:
  - Add `notifications` to `createServices`.
  - Add `forEachAccount(work)`, the scheduled-job entry point. It loops over `listAdmittedAccounts()` (new, in `lib/auth/accounts.ts`: users that pass `isAllowedEmail` and aren't banned) and calls the private factory for each one.
  - It catches and logs failures per account, so one account's error doesn't stop the rest.
  - Its doc comment says it is only for schedule handlers. The factory itself stays private.

## Actions, validators and settings

- `lib/actions/notifications.ts`: `dismissNotification(input)` runs inside `runAction`. `lib/validators/notifications.ts` checks the key against the two key formats.
- Extend `SettingsSchema` (`lib/validators/settings.ts`) with:
  - `overdueAlerts` and `unbilledAlerts` (booleans)
  - `unbilledAfterDays` (a string turned into an int, built like `PaymentTermsField`)
  - `emailDigest` (boolean)
- `SettingsService.update` already upserts the whole settings object, so it only needs the new columns.
- Add a third **Alerts** tab (`?tab=alerts`; a short label fits the phone tab bar) to `components/features/settings/tabs.ts`. Map the new fields to it in `FIELD_TABS` in `SettingsForm.tsx`. It holds:
  - "Remind me about unbilled work after [30] days"
  - A toggle for each of the two rules
  - "Email me a daily summary", with the hint "Sent to <login email> at 8am Eastern when something new comes up"
  - Extract the furniture form's "Exclude trade price" checkbox into a shared `CheckboxField` in `components/ui/form-field.tsx` and use it in both places.

## UI

- **`app/(app)/layout.tsx`**: load `notifications.list()` next to `hasSeenGuide()`, and pass it to a new `NotificationsProvider` (client context, following the `GuideProvider` pattern). Every `runAction` revalidates the layout, so marking an invoice paid or generating one refreshes the alerts.
- **`components/features/notifications/NotificationBell.tsx`**: a ghost icon button (`Bell`, matching how `AccountMenu`'s trigger is styled), placed before `AccountMenu` in `AppHeader`.
  - It shows a square count pip: red if anything is overdue, ink otherwise (the header has no client paint). It shows no pip when there are no alerts.
- **`NotificationList.tsx`**: opens in the existing `Sheet` primitive, which is a bottom sheet on phones and a dialog on desktop, so there's one code path and no new primitive.
  - Each row is a real `Link` to the alert's `href`, with a separate **Dismiss** button. Dismissing uses `useOptimistic`, like `FurnitureList` does.
  - With no alerts it shows "Nothing needs you right now."
  - Only the list scrolls (`overflow-y-auto overscroll-contain`), which keeps the no-scroll layout rule.
- **Phones**: the header is hidden on `/projects/*`, but the bell is visible on the project list, Earnings and Settings. The project list already flags overdue projects through `projectStanding`, so this feature adds no per-row badge.

## Email digest

- **Mail port**, mirroring `lib/storage`:
  - `lib/mail/mailer.ts`: `Mailer { send({ to, subject, text, html }) }`
  - `lib/mail/mailgun.ts`: Mailgun's messages API over `fetch` (no SDK), configured by `MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, and optional `MAIL_FROM` and `MAILGUN_API_URL`.
  - `lib/mail/smtp.ts`: `nodemailer`, configured by `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`.
  - `lib/mail/local.ts`: writes `.eml` files to `.data/mail/`.
  - `lib/mail/index.ts`: picks the driver from `MAIL_DRIVER` (`mailgun` by default, `smtp`, or `local` for development). Unknown values throw.
- **`lib/domain/notification-digest.ts`** (pure): `digestEmail({ name, notifications, origin })` returns the subject, plain text and simple inline-styled HTML.
  - Square corners, ink only, red for overdue.
  - It lists new alerts first, then a line saying how many are still open, and links to Settings to turn the email off.
  - `origin` comes from `BETTER_AUTH_URL`, falling back to `https://${VERCEL_PROJECT_PRODUCTION_URL}`.
- **`lib/notifications/digest.ts`**: `sendDigests()` calls `forEachAccount`, which for each account:
  - Skips the account if `emailDigest` is off.
  - Lists alerts, then claims the keys not yet delivered by email. It stops if there are none, so you never get an email that says nothing new.
  - Sends to the login email. If sending throws, it releases the claimed keys.
- **Schedule handler**: `app/api/schedules/notification-digest/route.ts` exports `POST = handleSchedule(sendDigests)` (adds the `@vercel/schedules` dependency).
  - It uses a private function target, so it has no public URL and needs no `CRON_SECRET`.
  - It also emits `metric()` counts for digests sent and failed (`@vercel/functions`, which is already a dependency).
- **`vercel.json`** (new):
  ```json
  {
    "functions": { "app/api/schedules/notification-digest/route.ts": { "experimentalTriggers": [{ "type": "schedule/v1beta" }] } },
    "schedules": { "notification-digest": { "schedule": "0 8 * * *", "timezone": "America/New_York", "function": "<build output path>" } }
  }
  ```
  Confirmed with `vercel build` (CLI 68; CLI 62 rejects the object form of `schedules`): the function is emitted at `api/schedules/notification-digest` with the `schedule/v1beta` trigger.
  - **Risk:** if the Next.js build output doesn't accept a `schedule/v1beta` trigger, fall back to a `path` target with a `CRON_SECRET` bearer check, and tell you before switching.

## Docs

Update `AGENTS.md`:
- A **Notifications** section covering the rules, keys, dismissals and deliveries, and the digest.
- `app/api` now also hosts the schedule handler.
- The architecture block gains `lib/mail/`.
- The "no email sending" line now says that mail goes to the designer only, never to clients.
- New env vars: `MAIL_DRIVER`, `MAILGUN_*`, `MAIL_FROM`, `SMTP_*`.

The roadmap's Phase 9 gets a "superseded by" note.

## Setup you'll do

1. Sign up for Mailgun's Free plan and add each designer's login email as an Authorized Recipient of the sandbox domain (each confirms once).
2. Set `MAILGUN_API_KEY` and `MAILGUN_DOMAIN` in Vercel (Production) with `vercel env add`.
3. Locally, add `MAIL_DRIVER=local` to `.env.local` in the main checkout. Treehouse copies it to worktrees; never copy it by hand.

## Verification

1. **Types and build:** `npx tsc --noEmit` and `pnpm build`.
2. **Migration:** `pnpm db:generate` and `pnpm db:migrate` against `maison_dev`.
3. **In the app** (`pnpm dev`, with `IMPERSONATE_USER` set to a test account), using SQL to backdate rows:
   - Set an invoice's `sent_at`/`due_at` in the past: an overdue alert appears in the bell with a red pip. Mark it paid: the alert disappears with no dismiss.
   - Backdate a pending charge's `created_at` by 40 days: an unbilled alert appears. Dismiss it, reload on another browser: it stays dismissed. Generate an invoice: the key changes and nothing reappears until it ages again.
   - In Settings → Alerts, switch a rule off: its alerts are hidden. Change the threshold to 50: the 40-day alert goes away.
   - Archive the project: the unbilled alert goes, the overdue one stays.
   - Phone viewport: the bell opens a bottom sheet, and the page itself doesn't scroll.
4. **Digest locally:** run `vercel dev` with `MAIL_DRIVER=local`, then `vercel schedules invoke notification-digest --local`.
   - A `.eml` file appears in `.data/mail/`.
   - Invoking again sends nothing (deliveries are claimed).
   - Turning the email digest off sends nothing.
5. **Real mail:** send once through Mailgun to confirm delivery (its events API shows accepted/delivered). After deploying, run `vercel schedules invoke notification-digest` and check `vercel schedules executions list notification-digest`.

## Not in this feature

Web push, "issued but never sent" alerts, furniture delivery dates, and repeat reminders for an alert that stays overdue (each alert state is emailed once and stays in the bell). Partial payments (#11) would change the overdue amount in `balances.ts`, `invoiceBalance` and the rule input together.
