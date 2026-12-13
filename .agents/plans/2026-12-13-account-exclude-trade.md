# Exclude trade price: an account setting, not a per-piece checkbox

**Status:** Draft for review

Related: [2026-11-24-furniture-markup.md](2026-11-24-furniture-markup.md), which
introduced the per-piece checkbox.

## Problem

Designers don't like the **Exclude trade price** checkbox on every piece of
furniture. Whether clients pay vendors directly is how a designer runs their
business, not a per-piece choice. One designer has every client pay vendors
and bills only her fee, so she has to tick the box on every piece and loses money
whenever she forgets. Others always buy the furniture themselves and never need
the box.

The setting should apply to the whole account: one switch, off by default,
**hidden from the UI for now** (set in Postgres for the designers who need it).
Every pending piece follows it, and invoiced pieces keep what they were billed
with.

A second fix rides along: the confirmation after logging furniture shows the
piece's full client price. It should show what will be invoiced, which is only
the fee when trade is excluded.

## Approach

Same pattern as markup (a nullable piece value inherits a default) and the
client price (invoicing freezes it on the row).

### Data

- `account_settings.exclude_trade boolean not null default false`. It stays out of
  `AccountSettings` and `SettingsService.get()`'s columns, so the settings form
  never sees or overwrites it (like `guide_seen_at`). Accounts without a
  settings row read as false.
- `furniture_items.exclude_trade` becomes **nullable, no default**. Null means the
  piece follows the account. `InvoiceService.generate` writes the resolved value
  when it freezes `client_price_cents`.
- New check `furniture_items_exclude_trade_frozen`:
  `invoice_id is null or exclude_trade is not null`.

Migration `0014_account_exclude_trade` changes no bills:

1. Add `account_settings.exclude_trade` (false everywhere).
2. Drop the default and `NOT NULL` on `furniture_items.exclude_trade`.
3. Unchecked pending pieces → null (they follow the account, which is off, so
   they bill the same). Checked pending pieces keep `true`, so they also bill the
   same. Invoiced pieces keep their value.
4. Add the check.

Turning it on for the designer who wants it, after deploying:

```sql
insert into account_settings (owner_id, exclude_trade)
select id, true from users where email = '<her email>'
on conflict (owner_id) do update set exclude_trade = true;
```

### Domain

`lib/domain/pricing.ts`:

- `PricedPiece.excludeTrade: boolean | null`.
- `ProjectPricing { markupBps; excludeTrade }` (the project's markup plus the
  account's rule), which `ProjectDetail` satisfies. `furniturePricing(item,
  project)` and its wrappers take it in place of `projectMarkupBps: number`, and
  resolve `item.excludeTrade ?? project.excludeTrade`. `FurniturePricing` gains
  the resolved `excludeTrade`.
- `buildBillableItems` takes `ProjectPricing & { charges, furniture }`;
  `FurnitureBillable` carries `excludeTrade` for `generate` to freeze.

### Server

- `lib/services/projects.ts`: one `accountExcludesTrade` subquery
  (`coalesce((select exclude_trade from account_settings where owner_id =
  projects.owner_id), false)`), used by `ProjectService.get` (→
  `ProjectDetail.excludeTrade`) and by the `outstanding` SQL twin
  (`coalesce(piece, account)`).
- `SettingsService.excludesTrade()`; `InvoiceService.generate` reads it and
  freezes `excludeTrade` next to `clientPriceCents`.
- `FurnitureSchema` drops `excludeTrade`, so add and edit never write it.

### UI

- `FurniturePriceFields` loses the checkbox and takes `project: ProjectPricing`
  (threaded through `FurnitureFields`, `EditFurnitureForm`,
  `InvoicedFurnitureForm`, the item page, and `LogForms`). Its live line still
  reads "Bill $X fee only" for such accounts. `InvoicedFurnitureForm` says
  "Client paid trade" from the resolved pricing.
- `LogFurnitureForm`'s confirmation shows `billedCents`, not `priceCents`.

## Alternatives considered

1. **A project setting** (built first, then changed at review). It puts the switch
   on every project when it is really one designer's way of working, and it adds
   UI that most designers never need.
2. **Copy the account value onto each piece when it is added.** No signature or
   SQL change, but flipping the account would not reach pieces already pending,
   and any future write path that forgets the copy bills the wrong amount.
   Inheritance is always right when read.
3. **Migrate the account on if its pending pieces were all checked.** It guesses
   from little data (an account with no pending pieces says nothing), and the
   per-piece `true` values already preserve every bill. Setting the flag by hand
   is explicit.

## Files

- `lib/db/schema.ts`, `lib/db/migrations/0014_account_exclude_trade.sql` + meta
- `lib/domain/pricing.ts`, `lib/domain/billing.ts`, `lib/domain/types.ts`
- `lib/services/projects.ts`, `lib/services/invoices.ts`, `lib/services/settings.ts`
- `lib/validators/furniture.ts`
- `components/features/furniture/FurnitureFields.tsx`
- `components/features/billing/EditItemForm.tsx`
- `components/features/projects/log/LogForms.tsx`
- `components/features/projects/ProjectLists.tsx`
- `app/(app)/projects/[id]/items/[itemId]/page.tsx`
- `AGENTS.md`

## Acceptance

- `npx tsc --noEmit` and `pnpm build` pass; the migration applies locally.
- With the account flag on, pending pieces show "to invoice" as markup only, and
  the project's `outstanding` (SQL) agrees with `furniturePricing` (TS), checked by
  script with the flag on and off.
- An invoiced piece's billed amount doesn't change when the flag changes.
- No checkbox on the add or edit piece screens; logging a piece confirms the
  invoiced amount.

## Risks

- Pieces checked before this change keep `true`, with no UI to clear it. For
  someone who turns the account flag on, that changes nothing. For others, it's
  what they chose. Find them with
  `select * from furniture_items where invoice_id is null and exclude_trade`.
