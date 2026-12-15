import { z } from 'zod';
import { MAX_PAYMENT_TERMS_DAYS, MAX_UNBILLED_AFTER_DAYS } from '@/lib/domain/settings';
import {
  OptionalEmailField,
  optionalPositiveMoneyField,
  optionalText,
  requiredText,
} from './fields';

const MAX_TEXT = 200;
const MAX_NOTE = 500;

const shortText = optionalText.pipe(
  z.string().max(MAX_TEXT, `Keep this under ${MAX_TEXT} characters`)
);

const PaymentTermsField = z
  .string()
  .trim()
  .refine((value) => {
    if (!/^\d+$/.test(value)) return false;
    return Number(value) <= MAX_PAYMENT_TERMS_DAYS;
  }, `Enter a whole number of days from 0 to ${MAX_PAYMENT_TERMS_DAYS}`)
  .transform(Number);

const UnbilledAfterDaysField = z
  .string()
  .trim()
  .refine((value) => {
    if (!/^\d+$/.test(value)) return false;
    const days = Number(value);
    return days >= 1 && days <= MAX_UNBILLED_AFTER_DAYS;
  }, `Enter a whole number of days from 1 to ${MAX_UNBILLED_AFTER_DAYS}`)
  .transform(Number);

/** The settings form: profile, business details, invoice terms, and alerts. */
export const SettingsSchema = z
  .object({
    name: requiredText('Your name is required').max(MAX_TEXT),
    companyName: shortText,
    businessAddress: optionalText.pipe(
      z.string().max(MAX_NOTE, `Keep the address under ${MAX_NOTE} characters`)
    ),
    businessEmail: OptionalEmailField,
    businessPhone: shortText,
    defaultHourlyRate: optionalPositiveMoneyField(
      'Default rate must be greater than zero'
    ),
    paymentTermsDays: PaymentTermsField,
    paymentNote: optionalText.pipe(
      z.string().max(MAX_NOTE, `Keep the note under ${MAX_NOTE} characters`)
    ),
    overdueAlerts: z.boolean(),
    unbilledAlerts: z.boolean(),
    unbilledAfterDays: UnbilledAfterDaysField,
    emailDigest: z.boolean(),
  })
  .transform(({ name, defaultHourlyRate, ...settings }) => ({
    name,
    settings: { ...settings, defaultHourlyRateCents: defaultHourlyRate },
  }));

export type SettingsFormValues = z.input<typeof SettingsSchema>;
export type SettingsInput = z.output<typeof SettingsSchema>;
