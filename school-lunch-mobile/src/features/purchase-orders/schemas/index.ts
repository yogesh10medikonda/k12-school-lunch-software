import { z } from 'zod';
import type { CreatePOInput, POStatus, POUnit } from '../types';

export const poItemSchema = z.object({
  ingredient: z.string().trim().min(1, 'Select an ingredient.'),
  quantityOrdered: z.number().gt(0, 'Quantity must be greater than 0.'),
  unit: z.enum(['g', 'ml', 'piece']),
  unitPrice: z.number().min(0, 'Unit price cannot be negative.'),
});

export const purchaseOrderSchema = z.object({
  vendor: z.string().trim().min(1, 'Select a vendor.'),
  expectedDelivery: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val),
      'Use YYYY-MM-DD date format.'
    )
    .optional(),
  status: z.enum(['Draft', 'Pending', 'Ordered', 'Received', 'Cancelled']),
  items: z.array(poItemSchema).min(1, 'Add at least one ingredient item.'),
  notes: z
    .string()
    .trim()
    .max(300, 'Notes must be 300 characters or fewer.')
    .optional(),
});

export interface RawPOItemRow {
  localId: string;
  ingredientId: string;
  ingredientName: string;
  currentStock?: number;
  quantityOrdered: string;
  unit: POUnit;
  unitPrice: string;
}

export interface RawPOForm {
  vendorId: string;
  expectedDelivery: string;
  status: POStatus;
  items: RawPOItemRow[];
  notes: string;
}

export function validatePOForm(
  raw: RawPOForm
): { ok: true; data: CreatePOInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!raw.vendorId.trim()) {
    errors.vendor = 'Select a vendor.';
  }
  if (raw.items.length === 0) {
    errors.items = 'Add at least one ingredient item.';
  }

  const parsedItems = raw.items.map((row, idx) => {
    const qty = row.quantityOrdered.trim() === '' ? NaN : Number(row.quantityOrdered);
    const price = row.unitPrice.trim() === '' ? 0 : Number(row.unitPrice);

    if (!Number.isFinite(qty)) {
      errors[`item_${idx}_qty`] = 'Enter a valid quantity.';
    }
    if (!Number.isFinite(price)) {
      errors[`item_${idx}_price`] = 'Enter a valid price.';
    }

    return {
      ingredient: row.ingredientId,
      quantityOrdered: qty,
      unit: row.unit,
      unitPrice: price,
    };
  });

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const check = purchaseOrderSchema.safeParse({
    vendor: raw.vendorId,
    expectedDelivery: raw.expectedDelivery.trim(),
    status: raw.status,
    items: parsedItems,
    notes: raw.notes.trim() ? raw.notes.trim() : undefined,
  });

  if (!check.success) {
    for (const issue of check.error.issues) {
      const p0 = issue.path[0];
      const p1 = issue.path[1];
      const p2 = issue.path[2];
      let key = String(p0 ?? 'form');
      if (p0 === 'items' && typeof p1 === 'number') {
        key =
          p2 === 'quantityOrdered'
            ? `item_${p1}_qty`
            : p2 === 'unitPrice'
            ? `item_${p1}_price`
            : `item_${p1}`;
      }
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      vendor: check.data.vendor,
      expectedDelivery: check.data.expectedDelivery ? check.data.expectedDelivery : null,
      status: check.data.status,
      items: check.data.items,
      notes: check.data.notes,
    },
  };
}