# Polish fixes (review group A)

**Status:** Approved (group A of the 2026-12-08 design review). Delivered on `claude/app-design-ux-review-amlo4z`; still needs merge approval.

## Problem

A walkthrough of the running app (desktop 1440px, phone 390px, seeded demo account) found nine small problems that make it feel unfinished or say the wrong thing:

1. An overdue invoice is hidden whenever the project also has work to invoice. `projectStanding` returns `ready` first and only `awaiting` carries `overdueCents`, so the list row and header say "$13,415 to invoice" while $6,875 is overdue.
2. On phones the project header truncates the client name ("Eleanor Whi…"), against the wrap-and-clamp rule.
3. The invoice composer labels furniture lines "trade price", but the amount shown is the client price, and trade is never meant to face the client.
4. The hours step asks "How long at Eleanor Whitfield?", which reads oddly.
5. The furniture price summary says "Margin $0.00 · 25% markup" before any price is typed.
6. On phones the composer's total sits below the fold; there is no way to include or leave off everything at once.
7. The project form puts Phone beside Client name, ahead of email, and runs every field together.
8. Every loading state is the word "Loading…".
9. On desktop, `/projects/new` opens its drawer over an empty area instead of a project.

## Approach

1. **Standing.** Every non-paid `Standing` carries `overdueCents` (`ready` included). The header appends "· $X overdue" to whichever label it shows. `RowStanding` shows the amount and its label, then a red pip line "$X overdue" whenever overdue > 0 (for `awaiting` the overdue line replaces "awaiting", as today). The priority order is unchanged.
2. **Header name.** `line-clamp-2 break-words` instead of `truncate`; the header grows by a line for long names.
3. **Composer detail.** Furniture lines show the vendor, or "Furniture" when there is none.
4. **Hours copy.** Client name as a small eyebrow, then "How long did you work?".
5. **Price summary.** Rendered only once a trade or client price is typed; the `aria-live` element stays mounted so screen readers still hear it appear.
6. **Composer.** The footer button reads "Create invoice · $X". A "Select all" / "Select none" text button sits beside the items count above the lines.
7. **Project form.** Three labelled groups: Client (name; email; phone), Project (name; address), Billing (rate, markup), then Wall color. A small `FormSection` helper inside `ProjectForm` (one `<fieldset>` + `<legend>`); no new shared primitive until a second form needs it.
8. **Loading.** A `Skeleton` primitive (`components/ui/skeleton.tsx`, `bg-muted`, `motion-safe:animate-pulse`, square). `app/(app)/loading.tsx` shows a neutral page skeleton; a new `app/(app)/projects/loading.tsx` renders inside the projects layout (sidebar stays put) with list rows on phones and a wall plus three columns on desktop.
9. **New project backdrop.** Extract the desktop half of `projects/page.tsx` into `DefaultProject` (`app/(app)/projects/default-project.tsx`), a server component that loads the first active project and renders `ProjectOverview` or `FirstProject`. `projects/page.tsx` and `projects/new/page.tsx` both render it on desktop.

## Alternatives considered

- **(1) Make overdue outrank "ready to invoice"** in `projectStanding`. Rejected: it changes the headline amount and the primary action the header implies (Invoice), and an overdue invoice is not something the designer acts on from the project wall. Showing it alongside keeps both facts visible.
- **(8) Route-specific skeletons for every page** (earnings, settings). Rejected for now: one neutral skeleton plus the projects one covers the slow paths; more can follow if a page feels janky.
- **(9) Parallel/intercepting routes** so the flow renders over whatever was open. Rejected: a larger routing change for a backdrop; reusing the `/projects` desktop content is simple and matches what Cancel returns to.

## Files

- `lib/domain/standing.ts`
- `components/features/projects/{ClientList, ProjectOverview, ProjectForm}.tsx`
- `components/features/invoices/InvoiceComposer.tsx`
- `components/features/projects/log/LogHoursForm.tsx`
- `components/features/furniture/FurnitureFields.tsx`
- `components/ui/skeleton.tsx` (new)
- `app/(app)/loading.tsx`, `app/(app)/projects/loading.tsx` (new)
- `app/(app)/projects/{page.tsx, default-project.tsx (new), new/page.tsx}`
- `AGENTS.md` (standing rule, loading)

## Verification

- `npx tsc --noEmit` and `pnpm build` pass.
- Seeded demo account, screenshots at 1440×900 and iPhone 13:
  - Eleanor (ready + overdue) shows the overdue line in the list (red) and header.
  - Phone header wraps "Eleanor Whitfield" onto two lines.
  - Composer: no "trade price"; button shows the total; Select none / all toggles.
  - Hours step copy; furniture step shows no margin line until a price is typed.
  - Project form groups; `/projects/new` on desktop shows a project behind the drawer.
  - Loading skeletons (throttle or screenshot the loading file directly).

## Risks

- `/projects/new` now runs the default project's queries too; two small reads.
- A two-line name makes the phone header taller; the lists still fit and scroll in their own panel.
