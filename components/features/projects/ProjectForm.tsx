'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { archiveProject, createProject, updateProject } from '@/lib/actions/projects';
import { useAction } from '@/lib/actions/use-action';
import { centsToInput, formatMoneyWhole } from '@/lib/domain/money';
import { markupToInput } from '@/lib/domain/pricing';
import {
  PAINTS,
  PAINT_NAMES,
  paintStyle,
  type Paint,
} from '@/lib/domain/paints';
import type { ProjectBalance } from '@/lib/domain/standing';
import type { Project } from '@/lib/domain/types';
import {
  ProjectSchema,
  type ProjectFormValues,
} from '@/lib/validators/projects';
import { FlowBack, FlowBody, FlowFooter } from '@/components/layout/FlowPanel';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TextField } from '@/components/ui/form-field';
import { ShareControl } from './ShareControl';
import { RestoreProjectButton } from './RestoreProject';

/** Creates a project, or edits `project` when given one. */
export function ProjectForm({
  project,
  initialPaint = 'verdigris',
  initialHourlyRate = '',
  closeHref,
  focusEmail = false,
  balance,
}: {
  project?: Project;
  initialPaint?: Paint;
  /** Pre-fills the rate of a new project, from the account's default. */
  initialHourlyRate?: string;
  closeHref: string;
  /** Opens with the email focused, when arriving to add or change it. */
  focusEmail?: boolean;
  /** An existing project's money, so archiving can warn about what is left. */
  balance?: ProjectBalance;
}) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(ProjectSchema, undefined, { raw: true }),
    defaultValues: {
      client: project?.client ?? '',
      name: project?.name ?? '',
      address: project?.address ?? '',
      clientEmail: project?.clientEmail ?? '',
      clientPhone: project?.clientPhone ?? '',
      hourlyRate: project ? centsToInput(project.hourlyRateCents) : initialHourlyRate,
      markup: project ? markupToInput(project.markupBps) : '0',
      budget: project?.budgetCents ? centsToInput(project.budgetCents) : '',
      paint: project?.paint ?? initialPaint,
    },
  });
  const { register, formState: { errors } } = form;

  const archived = project?.archivedAt != null;
  const paint = form.watch('paint');
  const client = form.watch('client').trim();

  const save = form.handleSubmit((values) =>
    project
      ? run(() => updateProject(project.id, values), () => router.push(closeHref))
      : run(
          () => createProject(values),
          ({ id }) => router.push(`/projects/${id}`)
        )
  );

  return (
    <form
      onSubmit={save}
      style={paintStyle(paint)}
      className="flex min-h-0 flex-1 flex-col"
    >
      <FlowBody className="pt-0 md:pt-0">
        <div className="-mx-6 mb-3 bg-primary px-6 pt-2 pb-3.5 text-primary-foreground transition-colors duration-300">
          <FlowBack href={closeHref} label={project ? 'Back' : 'Cancel'} />
          <h2 className="truncate pt-2 font-serif text-name font-normal">
            {client || 'New project'}
          </h2>
          <p className="text-label opacity-85">{PAINTS[paint].label}</p>
        </div>

        {archived && (
          <p className="mb-3 text-label text-muted-foreground">
            This project is archived, so its details are read-only. Restore it to make
            changes.
          </p>
        )}
        {/* `contents` keeps the grid layout; `disabled` locks every field at once. */}
        <fieldset disabled={archived} className="contents">
          <div className="grid gap-6">
            <FormSection legend="Client">
              <TextField label="Name" {...register('client')} error={errors.client} />
              {/* Full width: addresses run long, and a cut-off one is hard to check. */}
              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="Optional"
                autoFocus={focusEmail}
                {...register('clientEmail')}
                error={errors.clientEmail}
              />
              <TextField
                label="Phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="Optional"
                {...register('clientPhone')}
                error={errors.clientPhone}
              />
            </FormSection>

            <FormSection legend="Project">
              <TextField label="Name" {...register('name')} error={errors.name} />
              <TextField
                label="Address"
                placeholder="Optional"
                {...register('address')}
                error={errors.address}
              />
            </FormSection>

            <FormSection legend="Billing">
              <div className="grid grid-cols-2 gap-4">
                <TextField
                  label="Hourly rate"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  prefix="$"
                  {...register('hourlyRate')}
                  error={errors.hourlyRate}
                />
                <TextField
                  label="Furniture markup (%)"
                  type="number"
                  step="0.01"
                  min={0}
                  inputMode="decimal"
                  {...register('markup')}
                  error={errors.markup}
                />
              </div>
              <TextField
                label="Budget"
                hint="Optional. The project shows how much of it is spent."
                type="number"
                step="0.01"
                inputMode="decimal"
                prefix="$"
                {...register('budget')}
                error={errors.budget}
              />
            </FormSection>

            <fieldset>
              <legend className="pb-1.5 text-label font-medium text-foreground">Wall color</legend>
              <div className="mt-1.5 grid grid-cols-8 gap-1">
                {PAINT_NAMES.map((name) => (
                  <label
                    key={name}
                    title={PAINTS[name].label}
                    style={{ background: PAINTS[name].color }}
                    className="h-11 cursor-pointer transition-transform duration-200 ease-gallery has-checked:-translate-y-1.5 has-checked:shadow-[0_5px_0_-3px_var(--foreground)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground"
                  >
                    <input
                      type="radio"
                      value={name}
                      aria-label={PAINTS[name].label}
                      className="sr-only"
                      {...register('paint')}
                    />
                  </label>
                ))}
              </div>
            </fieldset>

            {error && <Alert>{error}</Alert>}
          </div>
        </fieldset>
        {/* Outside the fieldset: an archived project's page can still be turned off. */}
        {project && (
          <div className="grid gap-2.5 pt-2.5">
            <ShareControl project={project} />
            {balance && !archived && <ArchiveControl project={project} balance={balance} />}
          </div>
        )}
      </FlowBody>

      <FlowFooter>
        {project && archived ? (
          <RestoreProjectButton projectId={project.id} />
        ) : (
          <Button type="submit" size="xl" disabled={pending}>
            {pending ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </Button>
        )}
      </FlowFooter>
    </form>
  );
}

/** A titled group of fields, styled as a list section heading. */
function FormSection({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2.5">
      <legend className="pb-1.5 text-label font-medium text-foreground">{legend}</legend>
      {children}
    </fieldset>
  );
}

/**
 * Files a finished project under Archived, where it is read-only until
 * restored. Always asks first, and names any money still in play: work to
 * invoice or invoices awaiting payment.
 */
function ArchiveControl({
  project,
  balance,
}: {
  project: Project;
  balance: ProjectBalance;
}) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [confirming, setConfirming] = useState(false);

  const owed = [
    balance.outstandingCents > 0 && `${formatMoneyWhole(balance.outstandingCents)} to invoice`,
    balance.awaitingCents > 0 &&
      `${formatMoneyWhole(balance.awaitingCents)} awaiting payment`,
  ].filter(Boolean);

  return (
    <div className="border-t border-border pt-2.5">
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center text-label underline underline-offset-3"
      >
        Archive project
      </button>
      <p className="text-label text-muted-foreground">
        Files it under Archived, read-only until you restore it.
      </p>

      {confirming && (
        <ConfirmDialog
          title={`Archive ${project.client}?`}
          description={[
            owed.length > 0 && `${project.client} still has ${owed.join(' and ')}.`,
            'It moves under Archived and becomes read-only until you restore it. Its invoices and earnings are not affected.',
          ]
            .filter(Boolean)
            .join(' ')}
          confirmLabel="Archive project"
          cancelLabel="Keep it active"
          pending={pending}
          error={error}
          onClose={() => setConfirming(false)}
          onConfirm={() =>
            run(() => archiveProject(project.id), () => router.push('/projects'))
          }
        />
      )}
    </div>
  );
}
