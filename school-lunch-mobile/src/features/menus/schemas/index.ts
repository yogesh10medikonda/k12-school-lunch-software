import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid selection');

export const mealTypeSchema = z.enum(['Breakfast', 'Lunch', 'Snack']);
export const menuStatusSchema = z.enum(['Draft', 'Published', 'Completed']);

export const menuIngredientLineSchema = z.object({
  ingredient: objectId,
  quantityPerServing: z.coerce
    .number()
    .positive('Quantity per serving must be greater than zero'),
  unit: z.string().trim().min(1, 'Unit is required').max(20),
});

export const menuItemSchema = z.object({
  foodItem: objectId,
  servingSize: z.coerce
    .number()
    .positive('Serving size must be greater than zero'),
  ingredients: z.array(menuIngredientLineSchema).max(50).optional(),
});

export const menuFormSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  mealType: mealTypeSchema,
  expectedServings: z.coerce
    .number()
    .int('Servings must be a whole number')
    .min(1, 'Expected servings must be at least 1')
    .max(100000, 'Expected servings cannot exceed 100,000'),
  items: z.array(menuItemSchema).max(30).optional(),
  confirmPublishedEdit: z.boolean().optional(),
});

export type MenuFormValues = z.infer<typeof menuFormSchema>;
