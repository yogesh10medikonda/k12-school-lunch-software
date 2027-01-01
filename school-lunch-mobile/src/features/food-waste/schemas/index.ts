import { z } from 'zod';
import type { CreateFoodWasteInput, WasteMealType, WasteReason, WasteUnit } from '../types';

export const foodWasteSchema = z
  .object({
    date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
    mealType: z.enum(['Breakfast', 'Lunch', 'Snack']),
    foodName: z
      .string()
      .trim()
      .min(1, 'Food name is required.')
      .max(120, 'Food name must be 120 characters or fewer.'),
    foodItem: z.string().nullable().optional(),
    preparedQty: z.number().gt(0, 'Prepared quantity must be greater than 0.'),
    servedQty: z.number().min(0, 'Served quantity cannot be negative.'),
    wastedQty: z.number().gt(0, 'Wasted quantity must be greater than 0.'),
    unit: z.enum(['g', 'ml', 'piece', 'servings']),
    reason: z.enum([
      'Overproduction',
      'Plate Waste',
      'Spoilage / Expired',
      'Preparation Trim',
      'Quality Issue',
      'Other',
    ]),
    estimatedCost: z.number().min(0, 'Estimated cost cannot be negative.'),
    notes: z
      .string()
      .trim()
      .max(300, 'Notes must be 300 characters or fewer.')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.servedQty + data.wastedQty > data.preparedQty + 0.001) {
      ctx.addIssue({
        code: 'custom',
        path: ['wastedQty'],
        message: 'Served + Wasted cannot exceed Prepared quantity.',
      });
    }
  });

export interface RawFoodWasteForm {
  date: string;
  mealType: WasteMealType;
  foodName: string;
  foodItem: string | null;
  preparedQty: string;
  servedQty: string;
  wastedQty: string;
  unit: WasteUnit;
  reason: WasteReason;
  estimatedCost: string;
  notes: string;
}

export function validateFoodWasteForm(
  raw: RawFoodWasteForm
): { ok: true; data: CreateFoodWasteInput } | { ok: false; errors: Record<string, string> } {
  const prep = raw.preparedQty.trim() === '' ? NaN : Number(raw.preparedQty);
  const serv = raw.servedQty.trim() === '' ? 0 : Number(raw.servedQty);
  const wast = raw.wastedQty.trim() === '' ? NaN : Number(raw.wastedQty);
  const cost = raw.estimatedCost.trim() === '' ? 0 : Number(raw.estimatedCost);

  const preErrors: Record<string, string> = {};
  if (!Number.isFinite(prep)) preErrors.preparedQty = 'Enter a valid prepared quantity.';
  if (!Number.isFinite(serv)) preErrors.servedQty = 'Enter a valid served quantity.';
  if (!Number.isFinite(wast)) preErrors.wastedQty = 'Enter a valid wasted quantity.';
  if (!Number.isFinite(cost)) preErrors.estimatedCost = 'Enter a valid cost amount.';
  if (Object.keys(preErrors).length > 0) {
    return { ok: false, errors: preErrors };
  }

  const parsed = foodWasteSchema.safeParse({
    date: raw.date,
    mealType: raw.mealType,
    foodName: raw.foodName,
    foodItem: raw.foodItem || null,
    preparedQty: prep,
    servedQty: serv,
    wastedQty: wast,
    unit: raw.unit,
    reason: raw.reason,
    estimatedCost: cost,
    notes: raw.notes.trim() ? raw.notes.trim() : undefined,
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, errors };
  }

  return { ok: true, data: parsed.data };
}