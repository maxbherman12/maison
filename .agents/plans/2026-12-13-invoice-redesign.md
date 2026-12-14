# Invoice redesign: one look, two sections

**Status:** Approved (design iterated on the "Invoice redesign" canvas, option B3)

## Problem

Feedback on the current invoices (Ledger style):

1. The company name is too big.
2. Too many fonts and text sizes (Helvetica and Times in the PDF; Jost and Marcellus on screen).
3. No lines between items. (Superseded during iteration: the chosen design has *no* row rules.)
4. The invoice number and issue date add noise.
5. Every line carries "(Hours)" / "(Furniture)".

Time and furniture also need to read as separate sections with their own columns, and furniture should show the trade fee, as a percentage.

The three selectable styles (Gallery, Ledger, Atelier) go away: there is one invoice.

## The design (canvas option B3, final)

- A paint stripe across the top of the page (the client's paint accent).
- Letterhead: business name (18px, medium) and the sender details beneath it, muted. Nothing on the right: no invoice number, issue date, due date, or hourly rate.
- **Billed to**: client, project, and address, values in caps.
- **Design services** (section heading in paint): Date · Description · Amount. Logged time and flat charges together; no hours or rate columns.
- **Furnishings** (section heading in paint): Piece · Trade fee · Amount. Trade fee is the piece's markup percentage. No vendor or trade price.
- A muted rule under each table's column headings; no rules between rows; no subtotals.
- A final row under an ink rule: the payment note on the left, **Total due** on the right with the amount in paint.
- One family (Jost) at two weights, sizes 12 / 13 / 18 / 20 only. Values (titles, dates, client details) in caps with slight tracking; labels and amounts as written.
- Multi-page PDFs carry "Page n of m" only; no invoice number.

## Approach

### Data

- Drop the style concept from the app: delete `lib/domain/invoice-styles.ts` and every reader of the style.
- **Expand, then contract.** The dev database is shared with `main` and other worktrees, which still read `invoices.style` and `account_settings.invoice_style`. So this branch's migration (0014) is additive only, and the schema keeps the two columns and the `invoice_style` enum, marked retired and excluded from `AccountSettings`, `Invoice`, and the services' public columns. **Follow-up once this merges:** remove them from `lib/db/schema.ts` and generate the drop migration.
- Snapshot two things on each `invoice_line_items` row so the document never reads mutable source rows:
  - `date` (`date`, nullable): the charge's date for `hours`/`charge` lines.
  - `markup_bps` (`integer`, nullable): the piece's effective markup for `furniture` lines. Markup-priced pieces store the markup applied; fixed-price pieces store the markup that price implies over trade (`effectiveMarkupBps` in `lib/domain/pricing.ts`), or null when trade is 0.
- The migration backfills both for existing invoices: dates from `charges`; markup from the furniture row's frozen `client_price_cents` and `trade_cents` (both locked once invoiced).
- `FurnitureBillable` gains `markupBps` (effective), so the composer's draft and the generated invoice agree.

### Shared shape

`lib/domain/invoice-lines.ts` (pure, client-safe): `InvoiceLine` (`id`, `kind`, `title`, `amountCents`, `date`, `markupBps`) and `invoiceSections(lines)` → `{ services, furnishings }`, preserving order. The on-screen document, the composer draft, and the PDF all render through it, so the three cannot disagree about grouping.

### Screen

- `InvoiceDocument` is rewritten to the B3 design with real `<table>`s. It takes `lines` and an optional `toggle` (`excluded` ids + `onToggle`) for the composer, where each description cell holds a real button with the checkbox, keeping rows keyboard reachable.
- `InvoiceComposer` and `InvoiceDetailView` pass lines instead of children; the composer drops `issueDate`, the style, and the "Change style" link. The Paid stamp stays on the detail view, beside the total.
- Settings: delete `InvoiceStylePicker`, `InvoiceStylePreview`, `setInvoiceStyle`, `InvoiceStyleSchema`, and `SettingsService.setInvoiceStyle`. The Invoices tab keeps payment terms and the payment note.

### PDF

- `lib/invoices/pdf.ts` is rewritten to the same layout. Jost Regular and Medium (static TTFs, SIL OFL, in `lib/invoices/fonts/` with the licence) are embedded and subset with `@pdf-lib/fontkit`; read from disk at render time, and traced into the deployment with `outputFileTracingIncludes` for `/projects/**`.
- Pagination: a section's column headings repeat at the top of a continuation page.
- The PDF document title stays `Invoice #N` (metadata only, used by viewers); the filename is unchanged.

### Docs

Update `AGENTS.md`: invoice styles, settings, snapshots, and the rule "Trade and margin never reach the PDF" becomes "Trade never reaches the PDF; the markup percentage does."

## Alternatives considered

- **Keep the style token system with a single style.** Rejected: an abstraction with one member, plus dead enum columns. If styles return, they can return as a real need.
- **Derive dates and markup at read time from `charges` / `furniture_items`.** Those rows are locked once invoiced, so it would work, but every other printed detail is snapshotted on the invoice; one rule (the invoice is self-contained) is simpler to reason about than two.
- **Keep Helvetica in the PDF.** One family either way, but the PDF would no longer match the on-screen invoice or the approved design.
- **A third "Other charges" section for flat charges.** Rejected in the mockups: flat charges are design services without hours.

## Files

- `lib/db/schema.ts`, new migration in `lib/db/migrations/`
- `lib/domain/invoice-styles.ts` (deleted), `lib/domain/settings.ts`, `lib/domain/billing.ts`, `lib/domain/pricing.ts`, `lib/domain/invoice-lines.ts` (new)
- `lib/services/invoices.ts`, `lib/services/settings.ts`
- `lib/actions/settings.ts`, `lib/validators/settings.ts`
- `lib/invoices/pdf.ts`, `lib/invoices/fonts/*` (new)
- `components/features/invoices/InvoiceDocument.tsx`, `InvoiceComposer.tsx`, `InvoiceDetailView.tsx`, `InvoiceStylePreview.tsx` (deleted)
- `components/features/settings/SettingsForm.tsx`, `InvoiceStylePicker.tsx` (deleted)
- `app/(app)/projects/[id]/invoices/new/page.tsx`
- `next.config.mjs`, `package.json` (`@pdf-lib/fontkit`), `AGENTS.md`

## Verification

- `npx tsc --noEmit` and `pnpm build` pass.
- Migration applies on the dev database; existing line items get dates and markups.
- Render a PDF from sample data with hours, flat charges, markup and fixed-price furniture, a client-paid piece, and enough lines to paginate; check it against the canvas.
- In the app: Settings has no style picker; the composer draft and a generated invoice show both sections; toggling lines still works by keyboard.

## Risks and open questions

- **Pieces the client paid the vendor directly** bill only the fee, but the invoice shows the percentage and that fee with no explanation. Left as designed; a "Paid to vendor" note is a small follow-up if clients ask.
- **Markup is now printed.** Intentional, per the new design; trade price still never is.
- Existing invoices' stored PDFs are unchanged (they were sent as they were); only their on-screen view adopts the new design.
