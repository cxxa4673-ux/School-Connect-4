import { z } from 'zod';
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MAX_SUPPORT_MESSAGE_CHARS,
  MIN_DISPLAY_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  MIN_SUPPORT_MESSAGE_CHARS,
} from '../../constants/validation';

// Chose Zod over Yup because: smaller client bundle (-12KB) + native z.infer<>
// inference shared verbatim between React forms and Express route middleware.
// Learned this one the hard way — always trim & validate before DB/mailer writes.

export const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(MAX_PASSWORD_LENGTH),
});

export const signupFormSchema = loginFormSchema.extend({
  name: z
    .string()
    .trim()
    .min(
      MIN_DISPLAY_NAME_LENGTH,
      `Please enter your full name (at least ${MIN_DISPLAY_NAME_LENGTH} characters).`,
    )
    .max(MAX_DISPLAY_NAME_LENGTH),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email('Please enter the email address linked to your account.'),
});

export const SUPPORT_CATEGORIES = [
  'account',
  'billing',
  'academic',
  'institution',
  'other',
] as const;

export const contactSupportSchema = z.object({
  name: z
    .string()
    .trim()
    .min(MIN_DISPLAY_NAME_LENGTH, 'Please enter your name.')
    .max(MAX_DISPLAY_NAME_LENGTH),
  email: z.string().trim().email('Please enter a valid email address.'),
  category: z.enum(SUPPORT_CATEGORIES),
  message: z
    .string()
    .trim()
    .min(
      MIN_SUPPORT_MESSAGE_CHARS,
      `Please share a few more details (at least ${MIN_SUPPORT_MESSAGE_CHARS} characters).`,
    )
    .max(
      MAX_SUPPORT_MESSAGE_CHARS,
      `Message must be ${MAX_SUPPORT_MESSAGE_CHARS.toLocaleString('en-US')} characters or fewer.`,
    ),
});

export type LoginFormInput = z.infer<typeof loginFormSchema>;
export type SignupFormInput = z.infer<typeof signupFormSchema>;
export type ContactSupportInput = z.infer<typeof contactSupportSchema>;

export interface ValidationOutcome<T> {
  ok: boolean;
  data?: T;
  fieldErrors: Record<string, string>;
  firstError: string;
}

export function validateWithSchema<T>(
  schema: z.ZodType<T>,
  rawFormValues: unknown,
): ValidationOutcome<T> {
  const parseAttempt = schema.safeParse(rawFormValues);
  if (parseAttempt.success) {
    return { ok: true, data: parseAttempt.data, fieldErrors: {}, firstError: '' };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of parseAttempt.error.issues) {
    const fieldPath = issue.path.join('.') || '_form';
    if (!fieldErrors[fieldPath]) fieldErrors[fieldPath] = issue.message;
  }
  const firstError =
    parseAttempt.error.issues[0]?.message || 'Please check your input and try again.';
  return { ok: false, fieldErrors, firstError };
}
