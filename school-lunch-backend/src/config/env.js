import { z } from 'zod';

/**
 * Environment validation with Zod.
 * Secrets (MONGODB_URI, JWT_SECRET) live only in .env / platform env — never hardcoded.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.string().regex(/^\d+$/, 'PORT must be a number').default('5000'),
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
      .refine((v) => {
        const n = Number(v);
        return n >= 300 && n <= 604800;
      }, 'JWT_EXPIRES_IN_SECONDS must be between 300 and 604800'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!data.JWT_SECRET || data.JWT_SECRET.trim().length < 32) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be set and at least 32 characters in production',
        });
      }
    }
  });

const result = envSchema.safeParse(process.env);
if (!result.success) {
  console.error('Invalid environment variables:');
  console.error(result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;
