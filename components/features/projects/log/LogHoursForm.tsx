'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { logHours } from '@/lib/actions/charges';
import { useAction } from '@/lib/actions/use-action';
import { todayLocal } from '@/lib/domain/dates';
import { chargeForHours, formatMoneyWhole } from '@/lib/domain/money';
import type { ProjectDetail } from '@/lib/domain/types';
import { MAX_HOURS } from '@/lib/validators/fields';
import { FlowBody, FlowFooter } from '@/components/layout/FlowPanel';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/form-field';
import { LogFormFrame } from './LogForms';
import type { SavedEntry } from './ProjectLog';

const HOURS_STEP = 0.5;

const hoursWord = (hours: number) => (hours === 1 ? 'hour' : 'hours');

/**
 * A typed number of hours, rounded to the hundredth as `HoursField` saves it,
 * or null when the form would not accept it.
 */
function parseHours(text: string): number | null {
  if (text.trim() === '') return null;
  const hours = Math.round(Number(text) * 100) / 100;
  return Number.isFinite(hours) && hours > 0 && hours <= MAX_HOURS ? hours : null;
}

export function HoursStep({
  project,
  header,
  hours,
  date,
  onHoursChange,
  onDateChange,
  onNext,
}: {
  project: ProjectDetail;
  header: ReactNode;
  hours: number;
  date: string;
  onHoursChange: (hours: number) => void;
  onDateChange: (date: string) => void;
  onNext: () => void;
}) {
  // The field keeps what was typed, so "1." can become "1.25" on the way.
  const [text, setText] = useState(String(hours));
  const typed = parseHours(text);
  const amount = chargeForHours(typed ?? hours, project.hourlyRateCents);

  const setTyped = (next: string) => {
    setText(next);
    const parsed = parseHours(next);
    if (parsed !== null) onHoursChange(parsed);
  };
  const stepBy = (change: number) => {
    const next = Math.min(MAX_HOURS, Math.max(HOURS_STEP, (typed ?? hours) + change));
    setText(String(next));
    onHoursChange(next);
  };

  return (
    <>
      <FlowBody>
        {header}
        <p className="pt-3 text-label text-muted-foreground">{project.client}</p>
        <h2 className="pb-2.5 font-serif text-heading font-normal">
          How long did you work?
        </h2>
        <input
          aria-label="Hours"
          inputMode="decimal"
          value={text}
          onChange={(event) => setTyped(event.target.value)}
          onFocus={(event) => event.target.select()}
          aria-invalid={typed === null || undefined}
          className="w-full border-b border-transparent bg-transparent text-center font-serif text-hero text-paint-accent tabular-nums outline-none focus:border-foreground aria-invalid:text-destructive"
        />
        <p className="text-center text-label text-muted-foreground">
          {typed === null
            ? 'Type a number of hours, like 1.25'
            : `${hoursWord(typed)} · ${formatMoneyWhole(amount)} · tap to type`}
        </p>
        <div className="flex justify-center gap-7 pt-3">
          <StepButton label="Half an hour less" onClick={() => stepBy(-HOURS_STEP)}>
            −
          </StepButton>
          <StepButton label="Half an hour more" onClick={() => stepBy(HOURS_STEP)}>
            +
          </StepButton>
        </div>
        <div className="pt-3.5">
          <TextField
            label="Date"
            type="date"
            max={todayLocal()}
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </div>
      </FlowBody>
      <FlowFooter>
        <Button type="button" size="xl" disabled={typed === null} onClick={onNext}>
          Next
        </Button>
      </FlowFooter>
    </>
  );
}

function StepButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-14 place-items-center border border-foreground text-2xl transition-transform active:scale-95"
    >
      {children}
    </button>
  );
}

export function TaskStep({
  project,
  header,
  hours,
  date,
  fromTimer,
  onSaved,
}: {
  project: ProjectDetail;
  header: ReactNode;
  hours: number;
  date: string;
  /** The hours came from the running timer, which saving stops. */
  fromTimer: boolean;
  onSaved: (entry: SavedEntry) => void;
}) {
  const { run, pending, error } = useAction();
  const [note, setNote] = useState('');

  const save = (event: FormEvent) => {
    event.preventDefault();
    const title = note.trim();
    run(
      () => logHours(project.id, { title, date, hours: String(hours) }, fromTimer),
      ({ id }) =>
        onSaved({
          id,
          kind: 'charge',
          amountCents: chargeForHours(hours, project.hourlyRateCents),
          summary: `${title}, ${hours} ${hoursWord(hours)}.`,
        })
    );
  };

  return (
    <LogFormFrame
      question="What did you do?"
      header={header}
      onSubmit={save}
      pending={pending}
      error={error}
    >
      <TextField
        label="Description"
        required
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {project.recentTaskTitles.length > 0 && (
        <div className="pt-3">
          <p className="pb-1.5 text-label text-muted-foreground">Recent</p>
          <ul className="flex flex-wrap gap-1.5">
            {project.recentTaskTitles.map((title, index) => (
              <li
                key={title}
                className="min-w-0 motion-safe:animate-rise"
                style={{ animationDelay: `${index * 40}ms` }}
              >
                <button
                  type="button"
                  aria-pressed={note === title}
                  onClick={() => setNote(title)}
                  className="max-w-full truncate border border-border px-3 py-2 text-left text-label transition-colors hover:border-foreground aria-pressed:border-paint-accent aria-pressed:text-paint-accent max-md:min-h-11"
                >
                  {title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </LogFormFrame>
  );
}
