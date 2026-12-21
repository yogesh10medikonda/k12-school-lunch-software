import { z } from 'zod';

const optionalTrimmed = z.preprocess(
  (value) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.string().trim().optional()
);

const optionalEmail = z.preprocess(
  (value) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.string().trim().toLowerCase().email('Must be a valid email address').optional()
);

const optionalBoolString = z.preprocess(
  (value) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.enum(['true', 'false']).optional()
);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),

    PORT: z
      .string()
      .regex(/^\d+$/, 'PORT must be a number')
      .default('5000'),

    MONGODB_URI: z
      .string()
      .url('MONGODB_URI must be a valid MongoDB connection string'),

    FRONTEND_ORIGIN: z
      .string()
      .url('FRONTEND_ORIGIN must be a valid URL (never "*")'),

    JWT_SECRET: z.string().optional(),

    JWT_EXPIRES_IN_SECONDS: z
      .string()
      .regex(/^\d+$/, 'JWT_EXPIRES_IN_SECONDS must be a positive integer')
      .default('43200')
      .refine((value) => {
        const number = Number(value);
        return number >= 300 && number <= 604800;
      }, 'JWT_EXPIRES_IN_SECONDS must be between 300 and 604800'),

    // Onboarding email notifications
    ADMIN_NOTIFY_EMAIL: optionalEmail,
    SEND_ONBOARDING_RECEIPT_EMAIL: optionalBoolString,

    // Resend HTTPS email provider
    RESEND_API_KEY: optionalTrimmed,
    RESEND_FROM_EMAIL: optionalTrimmed,

    // Zoho SMTP fallback
    SMTP_HOST: optionalTrimmed,

    SMTP_PORT: z.preprocess(
      (value) =>
        typeof value === 'string' && value.trim() === '' ? undefined : value,
      z.string().regex(/^\d+$/, 'SMTP_PORT must be a number').optional()
    ),

    SMTP_SECURE: optionalBoolString,
    SMTP_USER: optionalTrimmed,
    SMTP_PASS: optionalTrimmed,
    SMTP_FROM_EMAIL: optionalTrimmed,
    SMTP_FROM_NAME: optionalTrimmed,
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!data.JWT_SECRET || data.JWT_SECRET.trim().length < 32) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message:
            'JWT_SECRET must be set and at least 32 characters in production',
        });
      }
    }

    if (data.RESEND_API_KEY && !data.RESEND_FROM_EMAIL) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_FROM_EMAIL'],
        message: 'RESEND_FROM_EMAIL is required when RESEND_API_KEY is set',
      });
    }
  });

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error('Invalid environment variables:');
  console.error(result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;