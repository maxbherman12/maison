'use client';

import { useState, type FormEventHandler, type ReactNode } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { addFlatCharge } from '@/lib/actions/charges';
import { addFurniture, setFurniturePhoto } from '@/lib/actions/furniture';
import { useAction } from '@/lib/actions/use-action';
import { todayLocal } from '@/lib/domain/dates';
import { dollarsToCents } from '@/lib/domain/money';
import { furniturePricing, markupToInput, pricingLabel } from '@/lib/domain/pricing';
import { projectRooms } from '@/lib/domain/furniture';
import type { Project, ProjectDetail } from '@/lib/domain/types';
import {
  FlatChargeSchema,
  type FlatChargeFormValues,
} from '@/lib/validators/charges';
import {
  FurnitureSchema,
  type FurnitureFormValues,
} from '@/lib/validators/furniture';
import { FlowBody, FlowFooter } from '@/components/layout/FlowPanel';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  ChargeAmountField,
  ChargeTitleDateFields,
} from '@/components/features/billing/ChargeFields';
import {
  FurnitureDeliveryFields,
  FurnitureExtraFields,
  FurniturePieceFields,
  FurniturePriceFields,
  FurnitureRetailField,
  FurnitureStatusField,
  typedPiece,
} from '@/components/features/furniture/FurnitureFields';
import { DraftPhotoField, photoForm } from '@/components/features/furniture/FurniturePhoto';
import type { SavedEntry } from './ProjectLog';

interface LogFormProps {
  project: Project;
  header: ReactNode;
  onSaved: (entry: SavedEntry) => void;
}

export function LogFormFrame({
  question,
  header,
  onSubmit,
  pending,
  error,
  submitLabel = 'Save',
  children,
}: {
  question: string;
  header: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  error: string | null;
  submitLabel?: string;
  children: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <FlowBody>
        {header}
        <h2 className="pt-3 pb-2.5 font-serif text-heading font-normal">{question}</h2>
        <div className="grid gap-2.5">
          {children}
          {error && <Alert>{error}</Alert>}
        </div>
      </FlowBody>
      <FlowFooter>
        <Button type="submit" size="xl" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </Button>
      </FlowFooter>
    </form>
  );
}

/** What a furniture stage draws with: the project, and the photo picked so far. */
interface StageContext {
  project: ProjectDetail;
  photo: Blob | null;
  setPhoto: (photo: Blob | null) => void;
}

const FURNITURE_STAGES = {
  piece: {
    question: 'What did you buy?',
    fields: ['name', 'vendor', 'trade', 'markup', 'clientPrice'],
    body: ({ project }: StageContext) => (
      <>
        <FurniturePieceFields />
        <FurniturePriceFields project={project} />
      </>
    ),
  },
  details: {
    question: 'Any last details?',
    fields: ['status', 'room', 'expectedOn', 'retail', 'link', 'tags', 'notes'],
    body: ({ project, photo, setPhoto }: StageContext) => (
      <>
        <DraftPhotoField photo={photo} onChange={setPhoto} />
        <FurnitureStatusField />
        <FurnitureDeliveryFields rooms={projectRooms(project.furniture)} />
        <FurnitureRetailField />
        <FurnitureExtraFields />
      </>
    ),
  },
} satisfies Record<
  string,
  {
    question: string;
    fields: (keyof FurnitureFormValues)[];
    body: (context: StageContext) => ReactNode;
  }
>;

export type FurnitureStage = keyof typeof FURNITURE_STAGES;

export function LogFurnitureForm({
  project,
  header,
  onSaved,
  stage,
  onNext,
}: LogFormProps & {
  project: ProjectDetail;
  stage: FurnitureStage;
  onNext: () => void;
}) {
  const { run, pending, error } = useAction();
  // Uploaded once the piece exists, since a photo needs a piece to belong to.
  const [photo, setPhoto] = useState<Blob | null>(null);
  const form = useForm<FurnitureFormValues>({
    resolver: zodResolver(FurnitureSchema, undefined, { raw: true }),
    defaultValues: {
      name: '',
      vendor: '',
      retail: '',
      trade: '',
      markup: markupToInput(project.markupBps),
      clientPrice: '',
      customMarkup: false,
      customPrice: false,
      link: '',
      tags: '',
      notes: '',
      status: 'Pending',
      room: '',
      expectedOn: '',
    },
  });
  const { question, fields, body } = FURNITURE_STAGES[stage];
  const isLastStage = stage === 'details';

  const save = form.handleSubmit((values) =>
    run(
      async () => {
        const added = await addFurniture(project.id, values);
        if (!added.ok) return added;
        // The piece is saved either way; a failed photo can be added from Edit.
        const photoFailed = photo
          ? !(await setFurniturePhoto(added.data.id, photoForm(photo))).ok
          : false;
        return { ok: true as const, data: { ...added.data, photoFailed } };
      },
      ({ id, photoFailed }) => {
        const pricing = furniturePricing(typedPiece(values), project);
        onSaved({
          id,
          kind: 'furniture',
          // What goes on the invoice: only the fee when the client paid trade.
          amountCents: pricing.billedCents,
          summary:
            `${values.name}, at ${pricingLabel(pricing)}.` +
            (photoFailed ? ' The photo did not upload; add it from Edit.' : ''),
        });
      }
    )
  );

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    if (isLastStage) return save(event);
    event.preventDefault();
    if (await form.trigger(fields, { shouldFocus: true })) onNext();
  };

  return (
    <FormProvider {...form}>
      <LogFormFrame
        question={question}
        header={header}
        onSubmit={submit}
        pending={pending}
        error={error}
        submitLabel={isLastStage ? 'Save' : 'Next'}
      >
        {body({ project, photo, setPhoto })}
      </LogFormFrame>
    </FormProvider>
  );
}

export function LogChargeForm({ project, header, onSaved }: LogFormProps) {
  const { run, pending, error } = useAction();
  const form = useForm<FlatChargeFormValues>({
    resolver: zodResolver(FlatChargeSchema, undefined, { raw: true }),
    defaultValues: { title: '', date: todayLocal(), amount: '' },
  });

  return (
    <FormProvider {...form}>
      <LogFormFrame
        question="What is the charge?"
        header={header}
        onSubmit={form.handleSubmit((values) =>
          run(
            () => addFlatCharge(project.id, values),
            ({ id }) =>
              onSaved({
                id,
                kind: 'charge',
                amountCents: dollarsToCents(Number(values.amount)),
                summary: `${values.title}.`,
              })
          )
        )}
        pending={pending}
        error={error}
      >
        <ChargeTitleDateFields />
        <ChargeAmountField />
      </LogFormFrame>
    </FormProvider>
  );
}
