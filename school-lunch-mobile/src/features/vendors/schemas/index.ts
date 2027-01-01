import { z } from 'zod';
import type { VendorIngredientInput, VendorInput, VendorStatus } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const vendorFormSchema = z.object({
  name: z.string().trim().min(1, 'Vendor name is required.'),
  contactPerson: z.string().trim().optional(),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || EMAIL_RE.test(v), 'Enter a valid email address.'),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  status: z.enum(['Active', 'Inactive']),
  rating: z.number().int('Rating must be a whole number.').min(1).max(5).nullable(),
  notes: z.string().trim().optional(),
});

export interface RawVendorForm {
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  status: VendorStatus;
  rating: number | null;
  notes: string;
}

export function validateVendorForm(
  raw: RawVendorForm
): { ok: true; data: VendorInput } | { ok: false; errors: Record<string, string> } {
  const parsed = vendorFormSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, errors };
  }

  const d = parsed.data;
  const payload: VendorInput = {
    name: d.name,
    status: d.status,
    email: d.email ? d.email : null,
    phone: d.phone ? d.phone : null,
    address: d.address ? d.address : null,
    rating: d.rating,
    notes: d.notes ? d.notes : null,
  };
  // Backend schema marks contactPerson optional (not nullable)
  if (d.contactPerson) {
    payload.contactPerson = d.contactPerson;
  }

  return { ok: true, data: payload };
}

export const vendorIngredientSchema = z.object({
  vendor: z.string().trim().min(1, 'Vendor is required.'),
  ingredient: z.string().trim().min(1, 'Ingredient name is required.'),
  price: z.number().min(0, 'Price cannot be negative.'),
  unit: z.string().trim().min(1, 'Unit is required.'),
});

export interface RawVendorPriceForm {
  ingredient: string;
  price: string;
  unit: string;
}

export function validateVendorPriceForm(
  vendorId: string,
  raw: RawVendorPriceForm
): { ok: true; data: VendorIngredientInput } | { ok: false; errors: Record<string, string> } {
  const priceNum = raw.price.trim() === '' ? NaN : Number(raw.price);
  if (!Number.isFinite(priceNum)) {
    return { ok: false, errors: { price: 'Enter a valid price.' } };
  }

  const parsed = vendorIngredientSchema.safeParse({
    vendor: vendorId,
    ingredient: raw.ingredient,
    price: priceNum,
    unit: raw.unit,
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