'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteCharge } from '@/lib/actions/charges';
import { deleteFurniture } from '@/lib/actions/furniture';
import { useAction } from '@/lib/actions/use-action';
import { buildBillableItems, totalCents } from '@/lib/domain/billing';
import { localDate, todayLocal } from '@/lib/domain/dates';
import { formatMoneyWhole } from '@/lib/domain/money';
import { timerHours } from '@/lib/domain/timer';
import type { ProjectDetail } from '@/lib/domain/types';
import { Confirmation } from '@/components/layout/Confirmation';
import { FlowBack, FlowBody } from '@/components/layout/FlowPanel';
import { Button, buttonVariants } from '@/components/ui/button';
import { CountUp } from '@/components/ui/count-up';
import { LogChargeForm, LogFurnitureForm, type FurnitureStage } from './LogForms';
import { HoursStep, TaskStep } from './LogHoursForm';
import type { LogType } from './log-types';

type Screen = 'type' | 'hours' | 'task' | FurnitureStage | 'charge';

const PATHS: Record<LogType, Screen[]> = {
  hours: ['type', 'hours', 'task'],
  furniture: ['type', 'piece', 'details'],
  charge: ['type', 'charge'],
};

const OPTIONS: { type: LogType; title: string; text: string }[] = [
  { type: 'hours', title: 'Time', text: 'Hours on this project' },
  { type: 'furniture', title: 'Furniture', text: 'A purchase, at trade price' },
  { type: 'charge', title: 'Other charge', text: 'A one-time expense' },
];

export interface SavedEntry {
  id: string;
  kind: 'charge' | 'furniture';
  amountCents: number;
  summary: string;
}

/** One question per screen: what is being logged, then only what that needs. */
export function ProjectLog({
  project,
  initialType,
  timerStartedAt,
}: {
  project: ProjectDetail;
  /** Skips the "what are you adding" question when the caller already knows. */
  initialType: LogType | null;
  /** The running timer being stopped: its time and date fill the hours step. */
  timerStartedAt?: Date;
}) {
  const closeHref = `/projects/${project.id}`;
  const firstStep = initialType ? 1 : 0;

  const [type, setType] = useState<LogType>(initialType ?? 'hours');
  const [step, setStep] = useState(firstStep);
  const [hours, setHours] = useState(() =>
    timerStartedAt ? timerHours(timerStartedAt, new Date()) : 2
  );
  const [date, setDate] = useState(() =>
    timerStartedAt ? localDate(timerStartedAt) : todayLocal()
  );
  // Only the first entry comes from the timer; saving it stops the timer.
  const [fromTimer, setFromTimer] = useState(Boolean(timerStartedAt));
  const [saved, setSaved] = useState<SavedEntry | null>(null);

  if (saved) {
    return (
      <Saved
        project={project}
        saved={saved}
        onLogAnother={() => {
          setSaved(null);
          setFromTimer(false);
          setStep(firstStep);
        }}
      />
    );
  }

  const path = PATHS[type];
  const screen = path[step];
  const header = (
    <>
      <div className="flex items-center justify-between">
        {step === firstStep ? (
          <FlowBack href={closeHref} />
        ) : (
          <FlowBack onClick={() => setStep(step - 1)} />
        )}
        <span className="text-label text-muted-foreground">
          Step {step - firstStep + 1} of {path.length - firstStep}
        </span>
      </div>
      <div className="flex gap-1.5 pt-1" aria-hidden="true">
        {path.slice(firstStep).map((name, index) => (
          <i
            key={name}
            className={
              index <= step - firstStep ? 'h-0.5 flex-1 bg-paint-accent' : 'h-0.5 flex-1 bg-border'
            }
          />
        ))}
      </div>
    </>
  );

  if (screen === 'type') {
    return (
      <FlowBody>
        {header}
        <h2 className="pt-3 pb-2.5 font-serif text-heading font-normal">
          What are you adding?
        </h2>
        {OPTIONS.map((option) => (
          <button
            key={option.type}
            type="button"
            onClick={() => {
              setType(option.type);
              setStep(1);
            }}
            className="flex items-baseline justify-between gap-3 py-3.5 text-left font-serif text-name"
          >
            {option.title}
            <small className="font-sans text-label text-muted-foreground">
              {option.text}
            </small>
          </button>
        ))}
      </FlowBody>
    );
  }

  const shared = { project, header, onSaved: setSaved };

  switch (screen) {
    case 'hours':
      return (
        <HoursStep
          {...shared}
          hours={hours}
          date={date}
          onHoursChange={setHours}
          onDateChange={setDate}
          onNext={() => setStep(2)}
        />
      );
    case 'task':
      return <TaskStep {...shared} hours={hours} date={date} fromTimer={fromTimer} />;
    case 'piece':
    case 'details':
      // One key across the stages, so answers survive moving between them.
      return (
        <LogFurnitureForm
          key="furniture"
          {...shared}
          stage={screen}
          onNext={() => setStep(step + 1)}
        />
      );
    case 'charge':
      return <LogChargeForm {...shared} />;
  }
}

function Saved({
  project,
  saved,
  onLogAnother,
}: {
  project: ProjectDetail;
  saved: SavedEntry;
  onLogAnother: () => void;
}) {
  const router = useRouter();
  const undo = useAction();
  const closeHref = `/projects/${project.id}`;
  const remove = saved.kind === 'charge' ? deleteCharge : deleteFurniture;
  const outstanding = totalCents(buildBillableItems(project));

  return (
    <Confirmation
      eyebrow={`Added to ${project.client}`}
      headline={
        <CountUp
          value={saved.amountCents}
          from={0}
          format={formatMoneyWhole}
          className="block font-serif text-[clamp(4rem,22vw,6.5rem)] leading-none tabular-nums"
        />
      }
      detail={
        undo.error ??
        `${saved.summary} ${formatMoneyWhole(outstanding)} is now ready to invoice.`
      }
      links={
        <>
          <Link
            href={`${closeHref}/items/${saved.id}`}
            className="inline-flex min-h-11 items-center text-label underline underline-offset-3"
          >
            Edit
          </Link>
          <button
            type="button"
            disabled={undo.pending}
            onClick={() =>
              undo.run(() => remove(saved.id), () => router.push(closeHref))
            }
            className="min-h-11 text-label underline underline-offset-3"
          >
            Undo
          </button>
        </>
      }
      footer={
        <>
          <Button
            type="button"
            variant="onPaintOutline"
            size="xl"
            onClick={onLogAnother}
          >
            Add another
          </Button>
          <Link
            href={closeHref}
            className={buttonVariants({ variant: 'onPaint', size: 'xl' })}
          >
            Done
          </Link>
        </>
      }
    />
  );
}
