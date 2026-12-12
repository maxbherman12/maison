import { z } from 'zod';
import { PAINT_NAMES } from '@/lib/domain/paints';
import {
  MarkupField,
  moneyField,
  optionalPositiveMoneyField,
  OptionalEmailField,
  optionalText,
  requiredText,
} from './fields';

const MAX_PHONE = 50;

export const ProjectSchema = z
  .object({
    client: requiredText('Client name is required'),
    name: requiredText('Project name is required'),
    address: optionalText,
    clientEmail: OptionalEmailField,
    clientPhone: optionalText.pipe(
      z.string().max(MAX_PHONE, `Keep the phone under ${MAX_PHONE} characters`)
    ),
    hourlyRate: moneyField('Hourly rate must be greater than zero', 'positive'),
    markup: MarkupField,
    budget: optionalPositiveMoneyField('Enter a budget above zero, or leave it blank'),
    paint: z.enum(PAINT_NAMES),
  })
  .transform(({ hourlyRate, markup, budget, ...project }) => ({
    ...project,
    hourlyRateCents: hourlyRate,
    markupBps: markup,
    budgetCents: budget,
  }));

export type ProjectFormValues = z.input<typeof ProjectSchema>;
export type ProjectInput = z.output<typeof ProjectSchema>;
