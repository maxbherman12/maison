# maison

Interior-design project management app. Next.js 16, React 19, Tailwind CSS v4, shadcn/ui, pnpm. Tracks clients, billable hours, furniture purchases, and generates PDF invoices.

## Feature workflow (required)

Every feature follows this sequence, in order. Do not skip a step, and never commit, push, or merge feature work into `main` yourself.

1. **Plan first.** Write a detailed plan before touching code: the problem, the proposed approach, at least one alternative considered and why it was rejected, and the files/modules affected. Optimize for clean code, extensibility, and simplicity — not the fastest patch. Store it in `.agents/plans/YYYY-MM-DD-<slug>.md` (see `.agents/plans/README.md`).
2. **Build in a worktree.** All implementation happens in a treehouse worktree on its own branch (see below), never in the main checkout.
3. **Review collaboratively.** When the work is done, walk the user through the changes (`git diff main...HEAD`, `git status`) and iterate on their feedback. Fix issues in the worktree.
4. **Wait for explicit approval.** Merging into `main` requires the user's explicit approval of *that* feature. Approval of a plan or of a review pass is not merge approval, and approval never carries over to another feature.
5. **Land and clean up.** Only after approval: merge into `main`, then return the worktree (`treehouse return <path>`) and delete the branch (`git branch -d <branch>`). Confirm the pool with `treehouse status`.

If you discover feature work already sitting on `main` or uncommitted in the main checkout, stop and ask before committing, merging, or discarding it.

## Worktrees (required)

All feature work happens in a treehouse worktree.
- Detect: `git rev-parse --git-dir` vs `--git-common-dir` differ inside a worktree.
- Main checkout: `treehouse get --lease --json`, then move into the printed `path` (add `-b <branch>`; default is detached HEAD). Fresh worktrees need `pnpm install`. Treehouse copies `.env.local` from the main checkout on every `get` (`.worktreeinclude`); never copy it by hand, or the next `get` of that slot fails seeding and quarantines it.
- Already in a worktree: stay there; acquire another only if instructed, and ask if unclear.
- Done: `treehouse return <path>`. Pool: `treehouse status`; protect a slot: `treehouse lease <name>`.

## Architecture (layered)

```
app/                 → Next.js App Router. Server Components read through services. Only auth, the invoice PDF, furniture photos, the invoice CSV export (`/api/exports/invoices`), and the schedule handler remain in app/api.
lib/actions/         → 'use server' mutations: session → validate → service → revalidate → ActionResult
lib/services/        → owner-bound business logic and Drizzle queries
lib/invoices/pdf.ts  → invoice PDF rendering
lib/storage/         → blob storage port + local/Vercel drivers
lib/mail/            → outgoing mail port + Mailgun/SMTP/local drivers (mail to the designer only)
lib/notifications/   → scheduled jobs over notifications (the daily digest)
lib/domain/          → pure, client-safe logic: money, dates, billing, furniture statuses, invoice status, types
lib/validators/      → Zod schemas, one per form, shared by client and server
lib/db/              → Drizzle schema + Postgres client
lib/auth/            → Better Auth server/client, session helpers, allowlist
components/ui/       → base primitives
components/layout/   → AppShell, AppHeader, AppNav, FlowPanel, Confirmation
components/features/ → feature components
```

Dependencies run one way: `app` and `components` → `actions` → `services` → `db`. Only `lib/services` and `lib/auth` import `db`. `lib/services/share.ts` is the one read without a session: keyed only on a share token, selecting an explicit list of client-safe columns. Add a column there only if the client should see it.

## Commands

- `pnpm dev` — dev server (Turbo)
- `pnpm build` — production build (`next build`); type errors fail it
- `pnpm start` — production server
- `npx tsc --noEmit` — type check
- `pnpm db:generate` — generate Drizzle migration from schema
- `pnpm db:migrate` — run Drizzle migrations against the database
- `pnpm db:studio` — open Drizzle Studio (local DB GUI)

No test, lint, or format scripts exist.

## Package manager

- `pnpm` (lockfile: `pnpm-lock.yaml`). `package.json` pins `packageManager: pnpm@12.3.4`.
- `node_modules` not committed; install before running.

## Data layer

- PostgreSQL via Drizzle ORM. Schema in `lib/db/schema.ts` (auth tables in `lib/db/auth-schema.ts`), client in `lib/db/client.ts`.
- Projects carry optional client contact details: `client_email` and `client_phone` (`not null default ''`).
- `projects.archived_at` (nullable) files a finished project away. Archive lives on the project's edit screen (`ProjectService.setArchived`) and always asks first, naming any work to invoice or invoices awaiting payment (the edit page passes that balance in). An archived project is **read-only until restored**: no new or edited items, furniture status, invoices, invoice status changes, or detail edits. The server enforces it (`activeProjectIds` and `ARCHIVED_MESSAGE` in `lib/services/scope.ts`, `isChangeable` in `InvoiceService`); the UI swaps actions for **Restore project** (`RestoreProject.tsx`), and flow routes show `ArchivedNotice`. Archived projects stay readable, keep their invoices and PDFs, and still count in Earnings. The project list shows them in a collapsed **Archived** section; desktop opens the first active project (`defaultProjectId` in `lib/domain/projects.ts`).
- **Money is integer cents** (`*_cents`). Dollars exist only in form inputs and formatters (`lib/domain/money.ts`). Never do arithmetic on dollars.
- **Markup is integer basis points** (`*_bps`, 2500 = 25%) on trade: trade $1,000 at 25% bills $1,250. Percents exist only in form inputs and `formatMarkup` (`lib/domain/pricing.ts`).
- Every primary key and row-reference column is a Postgres `uuid`. Better Auth is configured with `advanced.database.generateId: 'uuid'`.
- Domain types derive from the schema with `$inferSelect` in `lib/domain/types.ts`. `Invoice` omits `pathname` and `ownerId`; never select them into anything sent to the browser.
- `lib/db/client.ts` caps the `pg` pool at 5 connections per instance and attaches it to the Vercel runtime lifecycle (`attachDatabasePool`). The pool is cached on `globalThis` in development.
- `lib/services/index.ts` — `getServices()` is the single authenticated entry point and redirects to sign-in without a session. The factory behind it is private, so an owner id can only come from the session.
- Services (`ProjectService`, `ChargeService`, `FurnitureService`, `InvoiceService`, `SettingsService`) take `ownerId` in the constructor. Writes to charges and furniture are one statement scoped by the `activeProjectIds` subquery in `lib/services/scope.ts` (owned and not archived). Throw `AppError` for every expected failure.
- Correlated subqueries (`outstandingCents`, `awaitingCents`, `lineItemCount`, …) must wrap every column in `qualified()` from `lib/services/sql.ts`. Drizzle prints bare column names in a single-table select, so `${projects.id}` inside a subquery would silently resolve to the subquery's own `id`.
- `account_settings` holds one optional row per account (business details, payment terms, payment note, default hourly rate). `SettingsService.get()` falls back to `DEFAULT_SETTINGS` in `lib/domain/settings.ts`; writes upsert. The profile name lives in `users.name` and is saved with the settings. It also holds `guide_seen_at` (see Guide), which stays out of `AccountSettings`.
- `lib/actions/*` — each action takes `unknown`, parses with a Zod schema, and runs inside `runAction`, which maps `AppError`/`ZodError` to `{ ok: false, error }`, hides anything unexpected, and revalidates the app.
- `lib/validators/*` — one schema per form, used by the browser resolver (`raw: true`) and the action. Numeric inputs are strings; the dollars-to-cents transform runs only in the action's parse.

## Authentication and accounts

- Better Auth (v1.7) with the Google provider. Users, sessions, and accounts live in the same Postgres (`lib/db/auth-schema.ts`).
- `ALLOWED_EMAILS` is the admission boundary: comma-separated, case-insensitive, **fail-closed**. An unknown Google account cannot create a user.
- `lib/auth/session.ts` — `getSession()` (memoised per request), `requireSession()`, `requireUser()`, and `requireAdmin()` for `/admin`. Better Auth lives in `lib/auth/server.ts` and `lib/auth/client.ts`.
- `proxy.ts` only checks that a session cookie exists for page routes (or that the development-only `IMPERSONATE_USER` switch is active). Its matcher leaves `/sign-in` and the public `/c/` client pages alone. Every route handler and page verifies the real session and re-checks the allowlist, so removing an email locks out an existing cookie on its next request.
- Data is isolated per account. `projects.owner_id` and `invoices.owner_id` are `NOT NULL`; `hour_entries` and `furniture_items` inherit ownership through their project. Services take `ownerId` in the constructor, so there is no unscoped query path. Never build services with a client-supplied id.
- Invoice numbers are per account: the advisory lock key is `invoice_number:<ownerId>` and the unique index is `(owner_id, number)`.
- Admin access is the `role` column on `users` (`admin`), and that column is the only source of truth. Set it directly in Postgres for now; the change takes effect on the next request. Admins can impersonate non-admin accounts for up to one hour from `/admin`; impersonation swaps the session identity, so it still goes through the owner-scoped services. The banner in `app/(app)/layout.tsx` is the way back.
- There is no `legacy-owner` placeholder. The auth migration is a clean UUID baseline; an older database must be reset, not backfilled.
- Google Cloud setup: External consent screen, publish it (basic scopes need no review), redirect URIs `http://localhost:3000/api/auth/callback/google` and `https://<domain>/api/auth/callback/google`.

## Blob storage

- `lib/storage/blob-store.ts` defines the `BlobStore` port (`put`, `get`, `delete`). Services depend on this, not on a vendor SDK.
- `lib/storage/local.ts` writes to `.data/blobs/` (override with `LOCAL_BLOB_DIR`). Used when `BLOB_DRIVER=local`.
- `lib/storage/vercel.ts` uses private `@vercel/blob` blobs. Used when `BLOB_DRIVER=vercel` or unset.
- `lib/storage/index.ts` selects the driver; unknown values throw at startup.
- Invoice PDFs are stored at `invoices/<ownerId>/<invoiceId>.pdf` and served by `GET /api/invoices/[invoiceId]/pdf`. Never expose a blob pathname or URL to the browser.
- Furniture photos are resized in the browser (`resizePhoto`: JPEG, at most `PHOTO_MAX_EDGE` px, `MAX_PHOTO_BYTES`), sent to `setFurniturePhoto`, stored at `furniture/<ownerId>/<itemId>/<random>.jpg`, and served by `GET /api/furniture/[itemId]/photo?v=<photoVersion>` (private, immutable). `furniture_items.photo_pathname` never leaves the server: `FurnitureItem` (what the UI gets) carries `photoVersion`, a hash that changes with each photo; `FurnitureRecord` is the server-side row without it. Replacing, removing, or deleting a piece deletes the old blob. `next.config.mjs` raises the Server Action body limit to 4.5 MB for this.
- `.data/` is gitignored.

## Local database setup

1. PostgreSQL must be running (Homebrew `postgresql@16` or Docker).
2. Create the database: `createdb maison_dev`
3. Copy `.env.local` and set `DATABASE_URL=postgresql://<user>@localhost:5432/maison_dev` plus `BLOB_DRIVER=local`.
4. Run migrations: `pnpm db:generate` then `pnpm db:migrate`
5. Start dev server: `pnpm dev`

## State management

- Server state lives in Server Components. There is no client data cache. After a mutation, `runAction` calls `revalidatePath('/', 'layout')` and the new props arrive in the action's response.
- Call actions from client components with `useAction()` (`lib/actions/use-action.ts`), which provides `run`, `pending`, and `error`. Use `useOptimistic` over server props for instant feedback; `FurnitureList` is the example.
- Store ids in client state and derive objects from props, so a sheet closes by itself if its item disappears. Do not use effects to sync derived state.
- Forms: React Hook Form + `zodResolver(schema, undefined, { raw: true })`. Shared field sets read the form through `FormProvider`.

## Pages

- `app/(app)/` — authenticated routes, wrapped by a layout that verifies the session, plus `error.tsx`, `loading.tsx`, and `not-found.tsx`. Loading states are `Skeleton` blocks (`components/ui/skeleton.tsx`) shaped like the page, never bare "Loading…" text; `projects/loading.tsx` renders inside the projects layout so the desktop sidebar stays put.
- `app/(auth)/sign-in` — public Google sign-in page, beside (desktop) or under (phones) every paint painting down in turn.
- `app/manifest.ts`, `app/icon.tsx` (32, 192, 512, and maskable), and `app/apple-icon.tsx` make Maison installable. The icon is drawn in `lib/brand/app-icon.tsx` (an "M" path on ink above a band of paints), so building it fetches no font. The images in `public/` are unused scaffold leftovers.
- `/` — redirects to `/projects`
- `/projects` — project list on phones; the first project on desktop, beside the sidebar from `projects/layout.tsx`, or `FirstProject` when there are none (`DefaultProject` in `projects/default-project.tsx`, which also sits behind the `/projects/new` drawer on desktop). The app says "project" everywhere (nav, list, empty states); the client's name is what each row shows.
- `/projects/[id]` — project overview, rendered by `[id]/layout.tsx` so it stays mounted behind flows. Its `page.tsx` is intentionally empty.
- Flows, each rendered in `FlowPanel`: `/projects/new`, `/projects/[id]/edit`, `/projects/[id]/log`, labelled **Add** (`?type=hours|furniture|charge` skips the type question; `parseLogType` in `log/log-types.ts`), `/projects/[id]/items/[itemId]`, `/projects/[id]/invoices/new`, `/projects/[id]/invoices/[invoiceId]`
- `/earnings` — money received by month and by project, plus what is awaiting payment and overdue today (summed from `projects.list()`). `?range=6m|12m|ytd` (`parseEarningsRange` in `lib/domain/earnings.ts`) sets the months shown. Each month's bar stacks its clients' paints; tapping a project focuses the totals, labels, and insights (best month, monthly average, fees vs product split from `earningsInsights`) on it, and tapping a month focuses on that month. A month with nothing received draws a baseline, never a bar. Desktop links to the CSV of every invoice (`InvoiceService.exportRows`, `toCsv` in `lib/domain/csv.ts`).
- `/settings` — Profile (name and business details) / Invoices (payment terms and note) / Alerts tabs in one form (`?tab=` picks the first tab). There is one invoice design; no style setting.
- `/admin` — admin-only account list with impersonation
- `/c/[token]` (`app/(share)/`) — the client page: public, read-only, no session. The project's wall and its furniture by room with photos, status (in the client's words, `CLIENT_STATUS_LABELS`), and expected dates. Never money. Turned on, replaced, or off from **Client page** on the project's edit screen (`shareLink`, `stopSharing`); `projects.share_token` (unique, 32 random bytes) is the only credential, so replacing or turning it off 404s the old link at once, photos included (`/c/[token]/photo/[itemId]`). Archived projects stay shared until turned off. `next.config.mjs` sends `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex` for `/c/`.
- Routes under `/projects/[id]` load through `load-project.ts`, which renders not-found for a bad or unowned id and reads the project once per request (`cache`). The project's own page sets `themeColor` to its paint, so a phone's status bar matches the wall; flows and every other page stay white.

## Layout and scrolling

- `AppShell` renders the app's single `<main>`, `AppHeader`, and the phone `BottomNav`. To add a main page, add it to `PAGES` in `components/layout/AppNav.tsx`.
- On phones, routes under `/projects/` hide the header and bottom menu, because the project's painted wall replaces them.
- `FlowPanel` is a task on its own route: full screen on phones, a right-hand drawer on desktop. Build its contents from `FlowBody` (scrolls if long) and `FlowFooter`.
- The core of every phone screen must fit without scrolling. Only a list that grows with the user's data may scroll, inside its own panel.
- By default `<main>` scrolls. Pass `fill` to `AppShell` for viewport-first routes; the shell then makes `<main>` a non-scrolling flex column and the route must build a `min-h-0` flex chain.
- Use `overflow-y-auto overscroll-contain` only on the panel that genuinely needs to scroll. Do not add full-height page wrappers; the shell owns the viewport.

## Billing model

- Billable items are `charges` and `furniture_items`. A charge with `hours` is logged time; a charge with null `hours` is a flat custom charge. `invoice_id` points at the invoice it was billed on; `null` means pending.
- `buildBillableItems` in `lib/domain/billing.ts` derives pending items for the project lists, the composer, and generated invoices, so they always agree.
- `outstanding` is a SQL aggregate of uninvoiced items. Nothing stores it. `awaiting` (invoiced, unpaid) and `overdue` (sent, unpaid, past `due_at`) are SQL aggregates on `projects.list()` with a browser twin, `invoiceBalance` in `lib/domain/standing.ts`; keep them in step.
- `projectStanding` (`lib/domain/standing.ts`) is the one rule for what a project's money says: ready to invoice, else awaiting payment, else "All paid". Any overdue amount rides along with either headline, so work to invoice never hides an overdue invoice. The project list and the project header both use it. Never show "$0" as a headline.
- The app never emails clients. Creating an invoice makes the PDF; the designer sends it and marks it sent. **Email invoice** (`useInvoiceHandoff`) hands a draft from `lib/domain/invoice-email.ts` to the designer's own apps: the share sheet with the PDF attached wherever the browser can share files (phones, desktop Chrome/Safari), with the client's email copied to the clipboard because a share cannot set a recipient; otherwise a `mailto:` draft plus a PDF download. The email is the project's current `client_email` (not snapshotted), shown under the invoice with a link to `/projects/[id]/edit?invoice=<id>`, which returns to the invoice after saving. Email invoice stays disabled until the hook knows which path it will take. Afterwards it offers Mark sent; it never marks sent by itself. On a Sent or Overdue invoice the same button is **Email reminder** (`buildInvoiceReminder`), which changes no status. The detail view shows progress as a Created · Sent · Paid timeline (`InvoiceTimeline`), with the due date or days overdue under Paid.
- Furniture bills its **client price**, resolved by `furniturePricing` in `lib/domain/pricing.ts`: a fixed `furniture_items.client_price_cents` wins; otherwise trade plus the piece's `markup_bps`; otherwise trade plus the project's `markup_bps` (`not null default 0`). The piece form pre-fills both markup and client price; `customMarkup`/`customPrice` record whether the designer changed them, and unchanged values save as null so they keep following the project. Markup is rounded half up to the cent once per piece; the `outstanding` SQL in `lib/services/projects.ts` uses the identical integer expression, so keep the two in step.
- When a designer's clients pay vendors directly, `account_settings.exclude_trade` is true and their furniture bills only `max(client price − trade, 0)`. Its cost is 0, so the whole fee counts as product profit. It has **no UI yet**: set it in Postgres (off by default; it stays out of `AccountSettings`, so the settings form cannot overwrite it). `ProjectService.get` reads it onto `ProjectDetail.excludeTrade`, and the `outstanding` SQL reads the same subquery. `furniture_items.exclude_trade` is null while pending, so the piece follows the account (`item ?? account` in `furniturePricing`, `coalesce` in SQL); invoicing freezes the resolved value on the row (`furniture_items_exclude_trade_frozen` enforces it). Pending pieces checked before the per-piece checkbox was removed keep `true`.
- Generating an invoice freezes each piece's client price into `client_price_cents`. It freezes `exclude_trade` the same way. The billed amount is always derived from that price, trade, and `exclude_trade`, and all three are locked once invoiced. It also snapshots the designer's cost (trade, or 0 when the client paid) into `invoice_line_items.cost_cents`, which is what Earnings uses for product profit. Trade never reaches the invoice; the piece's markup does, printed as its trade fee.
- Invoiced items are locked: only furniture status, room, expected date, and photo can change. Services return a 409 for anything else.
- `InvoiceService.generate` is one transaction: lock per owner, lock the pending rows, recompute amounts from the database, allocate the number, snapshot the bill-to details and line items, render the PDF, upload, commit. The client only sends item ids.
- Invoice numbers are integers per account, displayed with `formatInvoiceNumber`.
- Invoice status is derived from `sent_at`, `due_at`, and `paid_at`. `due_at` is `sent_at` plus the account's `payment_terms_days`. Both steps are reversible from the invoice: `markUnsent` clears `sent_at` and `due_at` (unpaid only); `markUnpaid` clears `paid_at` and fills a missing `due_at` from `sent_at`. Display status with `INVOICE_STATUS_LABELS` (`Issued` reads "Not sent").
- Each invoice snapshots its sender (`from_name`, `from_details`, `payment_note`) at generation, so settings changes only affect new invoices. Each line snapshots what it prints: `date` on time and charge lines, and on furniture lines `markup_bps`, the trade fee (`effectiveMarkupBps`: the markup applied, or the markup a fixed price implies over trade; null without trade).
- `invoices.style`, `account_settings.invoice_style`, and the `invoice_style` enum are retired and unused, kept in the schema only until a follow-up migration drops them. Never read them.
- There is one invoice design. `InvoiceDocument` (screen) and `lib/invoices/pdf.ts` (PDF) lay it out alike from `invoiceSections` in `lib/domain/invoice-lines.ts`: a paint-accent stripe, the letterhead, Billed to, **Design services** (Date · Description · Amount; time and flat charges) and **Furnishings** (Piece · Trade fee · Amount), then the payment note beside Total due. Values print in spaced caps, rows are unruled, and there are no subtotals, invoice number, issue or due date on the document. The PDF embeds Jost Regular and Medium from `lib/invoices/fonts/` (SIL OFL; traced into the deployment by `outputFileTracingIncludes` in `next.config.mjs`).

## Notifications

- Alerts are derived on read, never stored: `buildNotifications` in `lib/domain/notifications.ts` (pure) over facts from `NotificationService` (`lib/services/notifications.ts`). Two rules:
  - **Overdue invoice**: sent, unpaid, `due_at` passed. Includes archived projects. Links to the invoice.
  - **Unbilled work**: an active project with `outstanding > 0`, where the later of its oldest pending item's `created_at` and its last invoice's `created_at` is at least `unbilled_after_days` old. Links to `/projects/[id]/invoices/new`.
- Each alert's `key` encodes the state that raised it: `invoice-overdue:<invoiceId>:<dueAt ISO>` and `unbilled:<projectId>:<lastInvoiceId|never>`. Paying or invoicing removes the alert because the facts change; re-sending or invoicing again makes a new key. `isNotificationKey` validates them.
- `notification_dismissals (owner_id, key)` hides an alert until its key changes. `notification_deliveries (owner_id, key, channel)` records what was delivered outside the app; add a `notification_channel` value for a new channel (web push) and reuse it.
- Settings (`account_settings`): `overdue_alerts`, `unbilled_alerts`, `unbilled_after_days` (1–365, default 30), `email_digest`, on the **Alerts** tab.
- UI: `app/(app)/layout.tsx` loads `notifications.list()` into `NotificationsProvider`; `NotificationBell` sits in `AppHeader` and opens `NotificationList` in a `Sheet`. Dismiss is optimistic. On phones the bell shows wherever the header does (not on `/projects/*`).
- **Daily digest**: the static Vercel Schedule `notification-digest` in `vercel.json` (08:00 `America/New_York`, Hobby jitter 15 min) runs the private function `app/api/schedules/notification-digest/route.ts` (`handleSchedule`). `sendDigests` (`lib/notifications/digest.ts`) uses `forEachAccount` from `lib/services/index.ts`, the only session-less entry point, over `listAdmittedAccounts()` (allowlisted, not banned). For each account with `email_digest` on, it claims undelivered keys, emails only those to the login email, and releases the claim if sending fails. No new alerts means no email. Keep the schedule's name stable.
- Test the digest locally with `MAIL_DRIVER=local`: `vercel dev` then `vercel schedules invoke notification-digest --local` (Vercel CLI 65+), or POST to the route with the schedule CloudEvent headers.

## Guide

- "How Maison works" is a paged walkthrough in `components/features/guide/`. Steps live in `GUIDE_STEPS` (`guide-steps.tsx`), each with an illustration built from app tokens that animates in piece by piece (`motion-safe:` only; steps slide with `animate-step-next`/`-back`); add a step by adding an entry, and keep each body short enough to fit a phone.
- `GuideProvider` in `app/(app)/layout.tsx` opens it automatically while `account_settings.guide_seen_at` is null, and closing that automatic opening calls `markGuideSeen`. Never while impersonating. Accounts that existed before the guide shipped were backfilled as seen.
- `useGuide().openGuide()` reopens it at any time: the account menu's **Tutorial** item, the empty project list, and the desktop `FirstProject` panel use it.

## Lists

- Project lists live in `components/features/projects/ProjectLists.tsx`. Each item appears in exactly one list.
- The Time list shows only work waiting to be invoiced; billed time lives on its invoice. Invoiced furniture stays listed (delivery continues) and says which invoice it is on ("On #N").
- Logged hours are typed or stepped (±0.5) in `HoursStep`, bounded by `MAX_HOURS` and rounded to the hundredth as `HoursField` saves them.
- The task step offers the project's five most recent time-entry titles (`ProjectDetail.recentTaskTitles`, billed ones included) as chips.
- Each project column ends with one muted summary line (`lib/domain/summaries.ts`): hours and amount to invoice, pieces delivered, billed and paid.
- Retail price is reference only and never billed; it sits on the second furniture step and under **More details** when editing.
- A piece has an optional photo (camera or library), `room`, and `expected_on`. Once any piece has a room, the furniture list groups under room headings (`groupByRoom`; pieces without one last, as "Other"), and the Room field suggests the project's rooms. Rows show the photo as a square thumbnail and "Arrives Dec 14", or in red "Late · was due Dec 2" (`deliveryNote`). Status, room, expected date, and photo stay editable after invoicing (`updateFurnitureDelivery`); a photo never reaches the PDF.
- Rows must be keyboard reachable through a real button or link, not only a row click.

## Styling

- Tailwind CSS v4 — no `tailwind.config.js`; design tokens as CSS variables in `app/globals.css` (`@theme inline`).
- Fonts: Marcellus (`font-serif`) for names and amounts, Jost for everything else, loaded with `next/font`.
- Use the type scale in `globals.css`: `text-hero`, `text-amount`, `text-heading`, `text-name`, `text-title`, `text-base`, `text-label`. `text-title` is a name in a narrow column, such as the desktop project sidebar.
- Let names wrap rather than truncate; clamp at two lines (`line-clamp-2`) so an ellipsis appears only when a name is genuinely long.
- Corners are square, everywhere: toasts, chart bars, pips and step buttons included, with no drop shadows. The only colors are ink, the client's paint, and red for delete and overdue.
- A paint has two roles. `bg-primary` is the wall: painted surfaces with `text-primary-foreground` on them. `paint-accent` (`bg-paint-accent`, `text-paint-accent`) is the paint as a mark on white — tab underlines, progress, status pips, the hours figure, checked boxes — and each paint's `accent` in `lib/domain/paints.ts` must reach 4.5:1 on white. Never put `bg-primary`/`text-primary` directly on white.
- An empty list shows `EmptyState` (`components/ui/empty-state.tsx`): a small drawing (`time`, `furniture`, `invoices`, `earnings`) that assembles itself, one line, and an optional action. Add a drawing there for a new kind of list.
- List section headings are `text-label font-medium text-foreground`; metadata beneath them stays `text-muted-foreground`.
- Each client owns a paint from `lib/domain/paints.ts`. `paintStyle(paint)` overrides `--primary` on a wrapper, so `bg-primary` and default buttons inside take that color. Portalled content needs its own wrapper, which is why `FlowPanel` takes `paint`.
- Motion lives in `globals.css` (`--ease-gallery`, `animate-*`) and is always `motion-safe:`; reduced motion also switches off view transitions.
- The wall's paint glides between projects on desktop: `PaintPane` (in `projects/layout.tsx`) wears the routed project's paint and animates it, because `--primary`, `--primary-foreground`, and `--paint-accent` are registered with `@property`. `ProjectOverview` marks its root `data-paint-scope`, and on desktop that scope inherits the pane's paint. The projects loading state is painted too, so the colour changes the moment a project is chosen.
- On phones a project's list stripe grows into its wall through React's `<ViewTransition>` (`WallTransition`, shared name `wall-<id>`). A name may be mounted only once, so only the visible copies opt in (`morph` on the phone `ClientList` and the routed `ProjectOverview`).
- Amounts that change in place roll to their new value with `CountUp` (`components/ui/count-up.tsx`); it renders the real value first, so there is no flash.
- `Toast` takes an optional `action` (Undo after a furniture status move).
- Use `cn()` from `@/lib/utils` (`clsx` + `tailwind-merge`) for class merging. It is taught the type scale, so `text-label` survives beside a text color; add new sizes there too.
- Icons from `lucide-react`.
- Path alias `@/*` → `./*`.

## Environment

- `.env.local` requires `DATABASE_URL`. Set `BLOB_DRIVER=local` for filesystem-backed invoice PDFs (stored in `.data/blobs/`). In production leave it unset (or set `vercel`); Vercel Blob needs `BLOB_READ_WRITE_TOKEN` or OIDC and private blob access. Do not commit real tokens.
- Mail: `MAIL_DRIVER=local` writes `.eml` files to `.data/mail/` (override with `LOCAL_MAIL_DIR`). In production leave it unset (or `mailgun`) and set `MAILGUN_API_KEY` and `MAILGUN_DOMAIN`. Today that is Mailgun's free sandbox domain, which only delivers to its authorized recipients, so add each designer's login email there. Mail comes from `Maison <maison@<domain>>` unless `MAIL_FROM` says otherwise; EU accounts set `MAILGUN_API_URL=https://api.eu.mailgun.net`. `MAIL_DRIVER=smtp` sends through any SMTP server instead (`SMTP_HOST`, `SMTP_PORT` (465 uses TLS), `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`). Missing values fail on the first send, not at startup.
- Development-only auth bypass: set `IMPERSONATE_USER=<user uuid>` in `.env.local` and restart `pnpm dev` to act as that account without Google OAuth. Find UUIDs with `select id, email from users;`. The variable is ignored in production; remove it (and restart) to return to Google sign-in. While active, the admin page is read-only and sign-out has no effect.
- Auth also requires `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `ALLOWED_EMAILS`. After the first sign-in, set `users.role = 'admin'` in Postgres. Set `BETTER_AUTH_URL` to the production origin; leave it unset on Preview so Better Auth infers the host.
- `.gitignore` excludes `node_modules`, `.next/`, `.vercel/`, `.data/`, `.env*.local`, `tsconfig.tsbuildinfo`.

## Version control

- Git initialized. Remote: `origin` (github.com/maxbherman12/maison).
- `main` is the integration branch. It only receives work through an approved feature branch — no direct commits, and no merging without the user's explicit approval (see Feature workflow).

## What to skip

- No tests, lint, CI, pre-commit, codegen exist. Do not invent commands for them.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
