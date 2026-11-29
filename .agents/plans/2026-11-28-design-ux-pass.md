# Design and UX pass

**Status:** Approved. Delivered as four feature branches; each still needs its own merge approval.

## Context

A design and UX review of Maison (code plus screenshots of the running app at 1440px and 390px) found that the visual identity is strong. The problems were elsewhere:

- The app doesn't say clearly where the money stands. A client shows "Settled" while a $300 invoice is unpaid, and a settled project leads with a large "$0".
- Light paints (Blush, Ochre) are used as text and accent colours on white, where they fail contrast.
- Logged time disappears once it's invoiced.
- The Earnings chart draws empty months as small bars.
- There are smaller problems with how easy things are to find, naming, and consistency.

The goal is to fix all of them without changing the look the app already has.

Decisions already made by the user:
- 4 themed branches, each reviewed and approved separately.
- Invoice status can be reversed from the invoice itself.
- Projects can be archived (search is deferred).
- "Projects" is the word used everywhere.

The tutorial (`components/features/guide/guide-steps.tsx`, merged in #16 after the review) repeats some of this copy ("Settled", "Log", "Clients") in its text and illustrations. Each branch updates the tutorial wherever it changes that copy.

Each branch follows the AGENTS.md workflow: its own treehouse worktree (`treehouse get --lease --json -b <branch>`, then `pnpm install`), a review of `git diff main...HEAD`, the user's explicit approval, a merge, then `treehouse return` and branch deletion. Each branch also updates AGENTS.md where it changes documented behaviour.

---

## Branch 1 — `payment-status`: show where the money stands

**1a. Per-project payment aggregates.**
- In `lib/services/projects.ts`, add two SQL subqueries next to `outstandingCents`:
  - `awaitingCents`: the sum of `invoices.total_cents` where `paid_at is null`.
  - `overdueCents`: the same, restricted to `sent_at is not null and due_at < now()`.
- Add both to `list()`, and extend `ProjectListItem` in `lib/domain/types.ts`.

**1a′. Fix for an existing bug found while building 1a.** Drizzle prints bare column names in a single-table select, so the existing `outstandingCents` subquery compared `charges.project_id` with `charges.id` and always returned 0: the project list said "Settled" even with work waiting to invoice. The furniture branch's `projects.markup_bps` also resolved to the piece's own column. `lineItemCount` had the same problem (nothing displays it). A new `qualified()` helper in `lib/services/sql.ts` qualifies every column in these subqueries.

**1b. One shared "standing" rule.**
- New `lib/domain/standing.ts`: `projectStanding({ outstandingCents, awaitingCents, overdueCents })` returns `{ amountCents, label, tone }`, picked in priority order:
  1. `ready to invoice`
  2. `awaiting payment`, plus `· $X overdue` when overdue > 0
  3. `All paid`, with no amount and tone `quiet`
- It's pure and client-safe, so the list and the header can't disagree.
- `ProjectOverview` gets the same three numbers from data it already holds: `buildBillableItems` for outstanding, and the `invoices` prop with `getInvoiceStatus` for awaiting and overdue.

**1c. Client list rows** (`components/features/projects/ClientList.tsx`):
- Render `projectStanding`, so a row shows "$300 awaiting payment" instead of "Settled".
- Overdue shows in red with the square pip (red is allowed for overdue).

**1d. Project header** (`ProjectOverview.tsx`):
- Lead with the standing amount and label. Never show "$0".
- When nothing is ready to invoice, drop the disabled Invoice button and make "Add" (branch 3 renames "Log") the single solid button.
- The `InvoiceComposer` empty state stays as a fallback for direct URLs.

**1e. Reversible invoice status.**
- `InvoiceService`:
  - `markUnsent(id)`: clears `sent_at` and `due_at`, only where `paid_at is null`.
  - `markUnpaid(id)`: clears `paid_at` and sets `due_at = coalesce(due_at, sent_at + terms)`, so an invoice paid without being sent comes back as "Sent" with a real due date.
  - Both are scoped by `isOwned` and return a 409 on the wrong state, the same way `markSent` and `markPaid` do.
- Actions `markInvoiceUnsent` and `markInvoiceUnpaid` in `lib/actions/invoices.ts`.
- `InvoiceDetailView`:
  - Add a quiet "Mark not sent" / "Mark unpaid" text button under the status line, confirmed through the existing `ConfirmDialog`.
  - Change the "cannot be undone" copy to "You can reverse this from the invoice."

**1f. Invoice status labels.**
- Add `INVOICE_STATUS_LABELS` to `lib/domain/invoices.ts` (`Issued → 'Not sent'`), so the list and the detail view use the same words. The internal union stays the same.

**1g. Tutorial.** Replace "Settled" in the tutorial's `ClientsIllustration` with "All paid", matching 1b.

**Alternative rejected:** storing a `balance` column on projects. AGENTS.md says nothing stores `outstanding`, and the same reasoning applies here: derive it in SQL and in the domain.

---

## Branch 2 — `paint-contrast`: paint accents and visual consistency

**2a. Accent shade for use on white.**
- Give each entry in `PAINTS` (`lib/domain/paints.ts`) an `accent` value that reaches at least 4.5:1 on `#ffffff`:
  - Blush and Ochre get darker shades (starting points: around `#A0524A` and `#8A5A0C`; check them with a script).
  - Paints that already pass reuse `color`.
- `paintStyle` also sets `--paint-accent`. `:root` sets `--paint-accent: var(--foreground)`, and `@theme inline` in `app/globals.css` adds `--color-paint-accent`.

**2b. Use the accent wherever paint sits on white.** `bg-primary`/`text-primary` stays on painted surfaces (header, buttons, Confirmation). Switch these to `paint-accent`:
- `StatusPips` (`ProjectLists.tsx`)
- the `SegmentedTabs` underline
- the step progress bar in `ProjectLog.tsx`
- the hours hero number in `LogHoursForm.tsx`
- the composer checkbox in `InvoiceComposer.tsx`
- the `paint-bar` accent in `InvoiceDocument`

**2c. Square-corner consistency.**
- `components/ui/toast.tsx`: square, no shadow.
- Earnings bars: remove `rounded-t-[4px]`.
- Hours `StepButton`: square.
- The overdue dots in `ProjectLists.tsx` and `InvoiceDetailView.tsx`: square pips.

**2d. Section headings.**
- List section headings (the `Column` heading in `ProjectOverview`, the `ClientList` heading, Earnings "By project") become `text-label font-medium text-foreground`.
- Metadata stays `text-muted-foreground`.
- This uses the existing type scale; no new tokens.

**Alternative rejected:** darkening the light paints themselves. That would change the clients' colours, which are the app's identity.

---

## Branch 3 — `project-flows`: project page and logging flows

**3a. Naming: "Projects" everywhere** (copy only; routes and component names stay the same):
- `PAGES` label in `AppNav.tsx`
- `ClientList` heading and empty state ("No projects yet")
- tutorial step copy and the `ClientsIllustration` / `LogIllustration` labels in `guide-steps.tsx`
- the `aria-label="All clients"` in `ProjectOverview`
- Earnings "By client" → "By project"
- `app/(app)/earnings/page.tsx` metadata
- AGENTS.md "client list" wording

**3b. "Log" → "Add".**
- Button label, `FlowPanel` title, and the first question "What are you adding?".

**3c. Add links where they're missing.**
- Generalise the log route: `ProjectLog` takes `initialType?: LogType` in place of `furnitureOnly`, and `log/page.tsx` parses `?type=hours|furniture|charge` (an unknown value means no preset).
- `ProjectOverview`: the Time column gets "Log time" (`?type=hours`) beside Furniture's "Add a piece", on desktop and in the phone tab.
- `ClientList`: "New project" becomes an `outline` `sm` button with a `Plus` icon.

**3d. Show invoiced time.** *Dropped after review: the user preferred the Time list to show only pending work. Invoiced furniture keeps the "On #N" wording.*
- New `buildWorkList(project)` in `lib/domain/billing.ts`: all charges, pending first (same sort as now), then invoiced ones newest first, each with `invoiceId`.
- `TimeList` renders invoiced rows muted, with the detail "On #1043". It gets the invoice numbers from a map built from the `invoices` prop.
- `FurnitureList` uses the same "On #1043" wording.
- Tab and column counts show the total number of rows. The header amount still shows what's pending.
- Invoiced rows already open read-only (`items/[itemId]/page.tsx` checks `invoiceId`).

**3e. Hours entry.**
- In `HoursStep`, the hero number becomes an `<input inputMode="decimal">` styled the same way, so tapping it lets you type a value such as 7 or 1.25.
- +/− keep 0.5 steps. Bounds come from `MAX_HOURS` in `lib/validators/fields.ts`, not the local `12`.

**3f. Lighter furniture first step.**
- Move Retail price out of `FurniturePriceFields` into a `FurnitureRetailField`.
- `FURNITURE_STAGES.piece` loses `retail`; `details` gains it.
- In `FurnitureFields` (the edit form), Retail moves into the collapsed section, renamed "More details".

**3g. Desktop empty state.**
- When there are no projects, `app/(app)/projects/page.tsx` renders a centred first-run panel (serif headline, one line of copy, "New project" button) instead of a blank area.

---

## Branch 4 — `earnings-archive`: Earnings and archiving

**4a. Empty months.**
- In `EarningsView`, a month with `totalCents === 0` renders only a hairline baseline (`border-b`), not a 2% bar.
- `showsValue` skips zero months.

**4b. Outstanding on Earnings.**
- The page also loads `projects.list()` and passes totals of `awaitingCents` and `overdueCents`.
- The summary line becomes "Fees $X · Product profit $Y", with a second line "$Z awaiting · $W overdue" (overdue in red only when > 0). This keeps the phone screen within one viewport.
- On desktop, reduce the chart height (`md:h-[324px]` → about 240px) so the chart and summary fill the space evenly.

**4c. Archive projects.**
- `lib/db/schema.ts`: `projects.archivedAt timestamptz` (nullable). Generate the migration with `pnpm db:generate` (`0008_…`; `0007` is the tutorial's `guide_seen` migration) and apply it with `pnpm db:migrate`.
- `ProjectService.setArchived(id, archived: boolean)`, scoped by `isOwned`. Actions `archiveProject` and `restoreProject` in `lib/actions/projects.ts`, each parsed with `IdSchema`.
- `ProjectForm` (edit mode) gets a quiet "Archive project" / "Restore project" text button above the footer. It's reversible, so there's no confirmation dialog. After archiving it goes to `/projects`.
- `ClientList`:
  - active projects first
  - archived ones in a collapsed `<details>` "Archived · n" at the bottom, muted
  - the desktop default project (`projects/page.tsx`) is the first active project
- An archived project's header shows "Archived" beside the project name.
- Earnings is unaffected, since archived projects still count.

---

## Critical files

- `lib/services/projects.ts`, `lib/services/invoices.ts`, `lib/db/schema.ts`
- `lib/domain/{standing (new), invoices, paints, billing, types}.ts`
- `lib/actions/{invoices, projects}.ts`
- `app/globals.css`
- `components/features/projects/{ClientList, ProjectOverview, ProjectLists, ProjectForm}.tsx`
- `components/features/projects/log/{ProjectLog, LogForms, LogHoursForm}.tsx`
- `components/features/invoices/{InvoiceDetailView, InvoiceComposer, InvoiceDocument}.tsx`
- `components/features/furniture/FurnitureFields.tsx`
- `components/features/earnings/EarningsView.tsx`
- `components/ui/{toast, segmented-tabs}.tsx`
- `components/layout/AppNav.tsx`
- `app/(app)/projects/{page.tsx, [id]/log/page.tsx}`
- `app/(app)/earnings/page.tsx`
- `AGENTS.md`

## Risks

- The new SQL subqueries add correlated work to `projects.list()`. That's fine at the expected size; `invoices_project` indexes already exist (confirm during implementation).
- `markUnpaid` takes a paid invoice out of Earnings. That's intended, and the confirmation copy says so.
- Branches 2 and 3 both touch `ProjectLists.tsx`. Merging them in order (1→4) keeps conflicts small.

## Verification (each branch)

1. `npx tsc --noEmit` and `pnpm build` pass. There are no test or lint scripts.
2. Run the dev server in the worktree with the dev-only switch passed on the command line (`IMPERSONATE_USER=<uuid> pnpm dev --port 3100`), leaving `.env.local` untouched.
3. Capture desktop (1440×900) and phone screenshots with headless Chrome using `--force-prefers-reduced-motion`. The phone captures use a 390×844 iframe wrapper, because headless windows won't go below ~500px. Compare them with the baseline captures in the scratchpad `shots/` folder.
4. Branch-specific checks:
   - **B1:** an unpaid invoice shows "awaiting payment" in the list and header. Mark sent → Mark not sent → Mark paid → Mark unpaid all round-trip. Overdue shows in red. No "$0" appears anywhere.
   - **B2:** a script computes the contrast of every `accent` against white and asserts at least 4.5:1. Visually check Blush and Ochre projects.
   - **B3:** `?type=hours|charge|furniture` each preset the flow. Typing 1.25 hours saves $187.50 at $150/hr. Invoiced time shows "On #N". The desktop empty state appears with zero projects (test against a scratch database or a new account).
   - **B4:** empty months show a baseline only. Archive → the project moves to "Archived" → Restore brings it back. The migration applies cleanly to `maison_dev`.
5. Walk through the diff with the user and merge only after their explicit approval of that branch.
