'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import {
  deleteCharge,
  updateFlatCharge,
  updateHours,
} from '@/lib/actions/charges';
import {
  deleteFurniture,
  updateFurniture,
  updateFurnitureDelivery,
} from '@/lib/actions/furniture';
import type { ActionResult } from '@/lib/actions/result';
import { useAction } from '@/lib/actions/use-action';
import { centsToInput, formatMoney } from '@/lib/domain/money';
import { furniturePriceCents, furniturePricing, marginCents, markupToInput } from '@/lib/domain/pricing';
import type { Charge, FurnitureItem } from '@/lib/domain/types';
import {
  EditHoursSchema,
  FlatChargeSchema,
  type EditHoursFormValues,
  type FlatChargeFormValues,
} from '@/lib/validators/charges';
import {
  FurnitureDeliverySchema,
  FurnitureSchema,
  type FurnitureDeliveryFormValues,
  type FurnitureFormValues,
} from '@/lib/validators/furniture';
import { FlowBack, FlowBody, FlowFooter } from '@/components/layout/FlowPanel';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  FurnitureDeliveryFields,
  FurnitureFields,
  FurnitureStatusField,
} from '@/components/features/furniture/FurnitureFields';
import { ItemPhotoField } from '@/components/features/furniture/FurniturePhoto';
import {
  ChargeAmountField,
  ChargeHoursField,
  ChargeTitleDateFields,
} from './ChargeFields';

interface FormProps {
  closeHref: string;
}

/** The back link, heading, and footer every edit screen shares. */
function EditFrame({
  title,
  closeHref,
  onSubmit,
  onDelete,
  pending,
  error,
  children,
}: FormProps & {
  title: string;
  onSubmit: () => void;
  onDelete?: () => Promise<ActionResult>;
  pending: boolean;
  error: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const remove = useAction();
  const [confirming, setConfirming] = useState(false);
  const shownError = error ?? remove.error;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <FlowBody>
        <div>
          <FlowBack href={closeHref} />
        </div>
        <h2 className="pt-3 pb-2.5 font-serif text-heading font-normal">{title}</h2>
        <div className="grid gap-2.5">
          {children}
          {shownError && <Alert>{shownError}</Alert>}
        </div>
      </FlowBody>

      <FlowFooter>
        {confirming && onDelete ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="xl"
              onClick={() => setConfirming(false)}
            >
              Keep it
            </Button>
            <Button
              type="button"
              size="xl"
              disabled={remove.pending}
              onClick={() =>
                remove.run(onDelete, () => router.push(closeHref))
              }
              className="bg-destructive text-white"
            >
              {remove.pending ? 'Deleting…' : 'Confirm delete'}
            </Button>
          </>
        ) : (
          <>
            {onDelete && (
              <Button
                type="button"
                variant="destructive"
                size="xl"
                onClick={() => setConfirming(true)}
              >
                Delete
              </Button>
            )}
            <Button type="submit" size="xl" disabled={pending}>
              {pending ? 'Saving…' : 'Save changes'}
            </Button>
          </>
        )}
      </FlowFooter>
    </form>
  );
}

export function EditHoursForm({ charge, closeHref }: FormProps & { charge: Charge }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const form = useForm<EditHoursFormValues>({
    resolver: zodResolver(EditHoursSchema, undefined, { raw: true }),
    defaultValues: {
      title: charge.title,
      date: charge.date,
      hours: String(charge.hours),
      amount: centsToInput(charge.amountCents),
    },
  });

  return (
    <FormProvider {...form}>
      <EditFrame
        title="Edit time"
        closeHref={closeHref}
        onSubmit={form.handleSubmit((values) =>
          run(() => updateHours(charge.id, values), () => router.push(closeHref))
        )}
        onDelete={() => deleteCharge(charge.id)}
        pending={pending}
        error={error}
      >
        <ChargeTitleDateFields />
        <ChargeHoursField />
        <ChargeAmountField hint="Changing the hours does not change the amount." />
      </EditFrame>
    </FormProvider>
  );
}

export function EditChargeForm({ charge, closeHref }: FormProps & { charge: Charge }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const form = useForm<FlatChargeFormValues>({
    resolver: zodResolver(FlatChargeSchema, undefined, { raw: true }),
    defaultValues: {
      title: charge.title,
      date: charge.date,
      amount: centsToInput(charge.amountCents),
    },
  });

  return (
    <FormProvider {...form}>
      <EditFrame
        title="Edit charge"
        closeHref={closeHref}
        onSubmit={form.handleSubmit((values) =>
          run(() => updateFlatCharge(charge.id, values), () => router.push(closeHref))
        )}
        onDelete={() => deleteCharge(charge.id)}
        pending={pending}
        error={error}
      >
        <ChargeTitleDateFields />
        <ChargeAmountField />
      </EditFrame>
    </FormProvider>
  );
}

/** What both furniture edit screens need besides the piece. */
interface FurnitureFormProps extends FormProps {
  item: FurnitureItem;
  projectMarkupBps: number;
  /** Rooms already used on the project, suggested in the Room field. */
  rooms: readonly string[];
}

export function EditFurnitureForm({
  item,
  projectMarkupBps,
  rooms,
  closeHref,
}: FurnitureFormProps) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const form = useForm<FurnitureFormValues>({
    resolver: zodResolver(FurnitureSchema, undefined, { raw: true }),
    defaultValues: {
      name: item.name,
      vendor: item.vendor,
      retail: centsToInput(item.retailCents),
      trade: centsToInput(item.tradeCents),
      markup: markupToInput(item.markupBps ?? projectMarkupBps),
      clientPrice: centsToInput(furniturePriceCents(item, projectMarkupBps)),
      customMarkup: item.markupBps !== null,
      customPrice: item.clientPriceCents !== null,
      excludeTrade: item.excludeTrade,
      link: item.link,
      tags: item.tags.join(', '),
      notes: item.notes,
      status: item.status,
      room: item.room,
      expectedOn: item.expectedOn ?? '',
    },
  });

  return (
    <FormProvider {...form}>
      <EditFrame
        title="Edit piece"
        closeHref={closeHref}
        onSubmit={form.handleSubmit((values) =>
          run(() => updateFurniture(item.id, values), () => router.push(closeHref))
        )}
        onDelete={() => deleteFurniture(item.id)}
        pending={pending}
        error={error}
      >
        <ItemPhotoField itemId={item.id} photoVersion={item.photoVersion} />
        <FurnitureFields projectMarkupBps={projectMarkupBps} rooms={rooms} />
      </EditFrame>
    </FormProvider>
  );
}

/**
 * A piece already on an invoice: its price is locked, but delivery continues,
 * so its status, room, expected date, and photo can still change.
 */
export function InvoicedFurnitureForm({
  item,
  projectMarkupBps,
  rooms,
  closeHref,
}: FurnitureFormProps) {
  // Invoicing froze the client price on the row, so this is what was billed.
  const { billedCents, costCents } = furniturePricing(item, projectMarkupBps);
  const router = useRouter();
  const { run, pending, error } = useAction();
  const form = useForm<FurnitureDeliveryFormValues>({
    resolver: zodResolver(FurnitureDeliverySchema, undefined, { raw: true }),
    defaultValues: {
      status: item.status,
      room: item.room,
      expectedOn: item.expectedOn ?? '',
    },
  });

  return (
    <FormProvider {...form}>
      <EditFrame
        title={item.name}
        closeHref={closeHref}
        onSubmit={form.handleSubmit((values) =>
          run(() => updateFurnitureDelivery(item.id, values), () => router.push(closeHref))
        )}
        pending={pending}
        error={error}
      >
        <p className="text-muted-foreground">
          {[
            item.vendor,
            `Trade ${formatMoney(item.tradeCents)}`,
            item.excludeTrade && 'Client paid trade',
            `Billed ${formatMoney(billedCents)}`,
            `Margin ${formatMoney(marginCents(billedCents, costCents))}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <ItemPhotoField itemId={item.id} photoVersion={item.photoVersion} />
        <FurnitureStatusField />
        <FurnitureDeliveryFields rooms={rooms} />
        <p className="text-label text-muted-foreground">
          This piece is on an invoice, so its price can no longer change.
        </p>
      </EditFrame>
    </FormProvider>
  );
}
