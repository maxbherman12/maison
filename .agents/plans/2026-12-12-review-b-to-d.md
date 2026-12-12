# Design review, groups B–D

**Status:** Approved scope (user: "all of it", 2026-12-12). Deposits (#34) are out of this round. Each feature below is its own commit on `claude/app-design-ux-review-amlo4z` and needs its own merge approval; `main` is merged only up to the last approved feature.

Follows [2026-12-08-polish-fixes](./2026-12-08-polish-fixes.md) (group A, merged). Numbers refer to the review list.

Decisions made with the user:
- Client page (#33): selections and delivery status only — names, photos, vendor, room, status, expected date. No prices, no hours. Unguessable link the designer can turn off or replace.
- Photos (#28): upload or camera only. No fetching of vendor pages.
- Photos stay in the app; invoice PDFs remain text-only.
- Deposits/retainers (#34): skipped.

Ground rules for every feature: square corners, no shadows, only ink, paint, and red (delete/overdue); every animation `motion-safe:` and off under reduced motion; phone screens fit without scrolling except data lists; money in cents; services own all queries; AGENTS.md updated where behaviour changes.

## Delivery order

Features build on each other in this order (later ones use earlier aggregates and columns), so they stack as consecutive commits rather than parallel branches. Approving feature N merges everything up to N.

| # | Feature | Items | Migration |
|---|---------|-------|-----------|
| F1 | Paint and motion | 13, 18, 19, 20, 21, 26 | – |
| F2 | Earnings | 17, 23, 32 | – |
| F3 | Daily flow | 10, 11, 12, 14, 15, 16, 22 | `timers` |
| F4 | First impressions | 24, 25, 27 | – |
| F5 | Furniture | 28, 29, 30 | furniture `photo_pathname`, `room`, `expected_on` |
| F6 | Budget | 31 | projects `budget_cents` |
| F7 | Client page | 33 | projects `share_token` |

---

## F1 — Paint and motion

**18. The wall glides between projects.** Register `--primary`, `--primary-foreground`, and `--paint-accent` with `@property` (`<color>`) in `globals.css`, so they interpolate. A new client `PaintPane` (components/features/projects) wraps the right-hand pane in `projects/layout.tsx`. It reads the route's project id (`useParams`), falls back to `defaultProjectId`, looks the paint up in the project list the layout already loads, and sets `paintStyle` on itself with a `.paint-glide` transition. `ProjectOverview` keeps its own `paintStyle` (phones, flows, default project) but marks its root `data-paint-scope`; on desktop, `.paint-glide [data-paint-scope]` inherits the pane's animated values (`!important` beats the inline style, scoped to that one selector). Because the URL changes as soon as the loading state commits, the wall starts gliding the moment a project is clicked, and `projects/loading.tsx` paints its skeleton wall `bg-primary` so the new colour shows under the placeholders.

**19. The stripe grows into the wall (phones).** React's `<ViewTransition>` (works in the App Router without config). The list stripe and the project header share `name={`wall-${id}`}` with `share="wall"`, `default="none"`. The phone skeleton in `projects/loading.tsx` becomes a client `ProjectWallSkeleton` that reads the id from params and carries the same name, so the stripe morphs into the skeleton wall in the navigation's own commit, and the skeleton hands over to the real wall. Names apply on phones only (`useIsDesktop`, a `useSyncExternalStore` media query), because the desktop sidebar and header are on screen together and duplicate names abort a transition. Reduced motion: a global rule switches off `::view-transition-*` animations.

**20. Amounts move when they change.** `CountUp` (components/ui) tweens from the previous value to the new one over ~600ms with `--ease-gallery`'s curve via `requestAnimationFrame`, formatting each frame with the given formatter. It renders the real value on the server and on first paint (no 0→N flash, no hydration mismatch) and animates only on change: after logging time the header rolls up, and Earnings rolls between months. Reduced motion renders the value directly. Used for the header standing amount, Earnings total, and the Add confirmation headline.

**21. Paid stamp and created moment.** `InvoiceDocument` takes `stamp?: { label: string; detail: string }`; the detail view passes "Paid" and the date. A square, paint-accent bordered stamp sits over the total, rotated −6°, entering with `animate-pop`. The composer's "Invoice created" confirmation shows a small sheet illustration that slides up (`animate-rise`) with the total on it.

**13. Furniture status feedback.** Status pips transition their colour (`transition-colors`, staggered by index). After a move, a toast "Bouclé lounge chair · Delivered" with **Undo** moves it back. `Toast` gains an optional `action`.

**26. Paper on desktop.** Composer and detail view wrap `InvoiceDocument` in a hairline-bordered sheet with padding on `md+`; phones unchanged.

*Alternative rejected:* a single `<ViewTransition name="project-wall">` for the desktop glide. Dynamic routes suspend into `loading.tsx` first, so the old and new walls never render in the same commit and the morph would pass through the grey skeleton. The persistent pane animates continuously regardless of loading.

---

## F2 — Earnings

**17. Bars in client paint.** Each month bar is a stack of segments, one per project (`month.clients`, largest at the bottom), in `PAINTS[paint].color`, separated by a 1px white gap. Rows in "By project" become buttons; choosing one dims every other project's segments to 25% and filters the totals to that project. Choosing a month still focuses the month; both can combine.

**23. Range and insights.** `?range=6m|12m|ytd` (default 6m) via a `SegmentedTabs`-style control above the chart; the page computes the window (`earningsWindow(range, now)` in `lib/domain/earnings.ts`). Below the summary: best month, monthly average (over months in range), and a fees/product split bar (two ink tones, labelled). Desktop fills the space beneath the chart with these; phones show best month and average in one line to stay within the viewport.

**32. CSV export.** `GET /api/exports/invoices` streams `invoices-YYYY-MM-DD.csv` (number, client, project, issued, sent, due, paid, total, fees, product profit — dollars with two decimals, ISO dates). `InvoiceService.exportRows()`; RFC 4180 escaping in `lib/domain/csv.ts`. Linked as "Download CSV" on Earnings. AGENTS.md lists it beside the PDF route.

*Alternative rejected:* building the CSV in the browser from page props. Earnings only holds the chosen window and no per-invoice rows.

---

## F3 — Daily flow

**10. Timer.** Table `timers (owner_id uuid pk → users, project_id uuid → projects on delete cascade, started_at timestamptz)`: at most one running timer per account, shared across devices. `TimerService` (`get`, `start(projectId)` — active projects only, replaces any running timer, `discard`). Actions `startTimer`, `discardTimer`. The project header gets a timer control: idle "Start timer"; running on this project a live `H:MM:SS` with **Stop** and a discard ✕. Stop opens `/projects/[id]/log?type=hours&timer=1`; `HoursStep` pre-fills the elapsed time rounded up to the quarter hour (min 0.25) and the date it started; saving with `timer=1` clears the timer in the same action (`logHours` input gains `fromTimer`). Running elsewhere, the project list row shows "Timing 0:42" in the paint accent. Archived projects cannot start one; archiving clears it.

**11. Command palette and shortcuts.** `CommandPalette` (base-ui Dialog) in `app/(app)/layout.tsx`, opened with ⌘K / Ctrl+K or `/`. Lists projects (client, project name, paint stripe; archived last), pages (Projects, Earnings, Settings), and — on a project — its actions (Add, Log time, Add a piece, Invoice, Edit). Typing filters by substring across client and project name. Single-key shortcuts on desktop, ignored while typing in a field or with a modifier: `N` new project, `A` add, `T` log time, `F` add a piece, `I` invoice, `E` edit. `?` lists them. The layout passes the lightweight project list (already loaded by `projects.list()`).

**12. Task suggestions.** `TaskStep` shows up to five distinct recent titles from this project's time entries (newest first) as square chips; tapping fills the description. Needs invoiced charges' titles too, so `ProjectDetail` gains `recentTaskTitles: string[]` from a small service query.

**14. Needs attention.** `projects.list()` gains `unsentCount` (invoices issued but not sent), `toOrderCount` (furniture `Pending`), `oldestPendingOn` (oldest uninvoiced charge date). `needsAttention(projects, now)` in `lib/domain/attention.ts` returns lines in priority order: overdue invoices, drafts not sent, unbilled work older than 30 days, pieces to order (and, after F5, late deliveries). The project list shows a compact "Needs attention" group above Projects when any exist, each line linking to its project.

**15. Invoice timeline.** The detail view's status line becomes three pips (Created · Sent · Paid) in the paint accent with their dates, plus "Due Dec 2" / "6 days overdue" in red when overdue.

**16. Reminder.** On Sent/Overdue invoices "Email reminder" uses `useInvoiceHandoff` with `buildInvoiceReminder` (lib/domain/invoice-email.ts): a polite nudge naming the number, total, and due date. It never changes status.

**22. Column summaries.** Each project column ends with one muted line: Time "9.5 hours · $1,727.50"; Furniture "1 of 4 delivered"; Invoices "$11,075 billed · $4,200 paid". Shown on phones under the active tab too.

*Alternative rejected (timer):* `localStorage`. A timer started on the phone at a site visit must stop from the laptop.

---

## F4 — First impressions

**24. Sign-in.** Eight paint stripes (the `PAINTS` colours) painting down one after another (`animate-paint-down`, staggered) beside the wordmark on desktop, across the top on phones.

**25. Empty states.** `EmptyState` (illustration + one line + optional action) with three small token-built drawings — time (stacked bars), furniture (a chair of squares), invoices (a sheet) — animating in like the guide's. Used by the three project lists and Earnings' "By project".

**27. Installable, with painted status bar.** `app/manifest.ts` (name, `display: standalone`, white background), icons generated with `ImageResponse` (`app/icon.tsx`, `app/apple-icon.tsx`: the "M" in Marcellus on ink). `generateViewport` in `projects/[id]/layout.tsx` sets `themeColor` to the project's paint, so the phone's status bar matches the wall; elsewhere white.

---

## F5 — Furniture

Migration: `furniture_items.photo_pathname text null`, `room text not null default ''`, `expected_on date null`.

**28. Photos.** The edit screen and the Add flow's details step get a photo field (camera or library: `accept="image/*"`). The browser downsizes to max 1600px JPEG (canvas) before upload, so no image library on the server. Action `setFurniturePhoto(id, FormData)` validates type/size (≤ 4 MB after resize), stores `furniture/<ownerId>/<itemId>/<random>.jpg` through `BlobStore`, deletes the previous blob, and is blocked on archived projects (invoiced pieces may still get a photo — it does not affect billing). `removeFurniturePhoto`. Served by `GET /api/furniture/[itemId]/photo` (owner-scoped, private cache). Rows show a 44px square thumbnail. Deleting a piece deletes its photo. The pathname never reaches the browser; the domain type exposes `hasPhoto`.

**29. Rooms.** A Room field (with a `datalist` of the project's rooms) on the piece. When any piece has a room, the furniture list groups under room headings (no room last as "Other").

**30. Expected delivery.** "Expected" date on the piece. Rows say "Arrives Dec 14", or in red "Late · was due Dec 2" when past and not delivered. Late pieces join Needs attention.

*Alternative rejected (rooms):* reusing `tags[]`. Tags are free-form and multi-valued; grouping needs exactly one room.

---

## F6 — Budget

Migration: `projects.budget_cents integer null` (> 0). Project form → Billing gains "Budget" (optional). The header shows a thin bar (paint-foreground on the wall) of committed spend = invoiced totals + work to invoice, with "62% of $40,000". Over budget: the bar fills and the text says "$2,300 over budget" in bold (no red: red is reserved for delete and overdue).

---

## F7 — Client page

Migration: `projects.share_token text null unique`. `ProjectService.enableShare` (32 random bytes, base64url), `disableShare`, `regenerateShare`. The edit screen gets a "Client page" section: turn on, copy link, replace link (kills the old one), turn off.

Public route `app/(share)/c/[token]/page.tsx`, outside the authenticated group; `proxy.ts` lets `/c/` through. `lib/services/share.ts` is the one unauthenticated read: it looks up by token and selects only client name, project name, paint, and per piece name, vendor, room, status, expected date, `hasPhoto`. No prices, trade, markup, hours, invoices, or owner details. Photos via `GET /c/[token]/photo/[itemId]` (checks the piece belongs to the token's project). The page is the painted wall plus the furniture grouped by room with status pips. `robots: noindex`, `Referrer-Policy: no-referrer`. Archived projects stay viewable until turned off.

*Alternative rejected:* signed expiring URLs. The client should be able to bookmark the page; revocation covers the risk.

---

## Verification (each feature)

1. `npx tsc --noEmit` and `pnpm build`.
2. Dev server against the seeded scratch database with `IMPERSONATE_USER`; desktop 1440×900 and iPhone 13 screenshots of every touched screen, reduced motion on and off where motion is involved.
3. Migrations generated with `pnpm db:generate` and applied to the scratch database.
4. Feature-specific: F1 glide/morph observed mid-transition in Chromium; F2 CSV opens with correct sums; F3 timer survives reload and a second browser context; F5 photo upload round-trip and blob cleanup; F7 token page shows no money anywhere (grep the HTML for `$`) and 404s after turning off.

## Risks

- View transitions are progressive enhancement; Safari differs. Nothing depends on them.
- `@property` registration makes `--primary` typed; an invalid value would fall back to the initial ink. All paints are hex.
- `projects.list()` grows more correlated subqueries (F3, F5). Fine at a designer's scale; indexes exist on the foreign keys.
- The client page is the first unauthenticated data path. Its service is separate, token-only, and selects an explicit column list.

## Revision after review (2026-12-12)

The user cut four pieces after trying the branch locally: the timer (10), the command palette and shortcuts (11), Needs attention (14, and late pieces joining it from 30), and the budget (F6, 31). They are removed in one commit on top of the stack rather than by rewriting F3 and F6, so the reviewed history stays intact and anyone who already ran 0009–0012 keeps a valid migration chain. Migration `0013_remove_timer_and_budget` drops `timers` and `projects.budget_cents`; on a fresh database 0009/0011 create them and 0013 drops them.

*Alternative rejected:* deleting migrations 0009 and 0011 and regenerating the later snapshots. Cleaner history, but any database that already applied them (the user's local one) would be left with a journal Drizzle no longer recognises.

Kept from F3: recent task chips, column summaries, the invoice timeline and Email reminder, and the `cn()` type-scale fix. Kept from F5: the red "Late" delivery note on furniture rows.
