export type VendorStatus = 'Active' | 'Inactive';

export const VENDOR_STATUSES: VendorStatus[] = ['Active', 'Inactive'];

export const COMMON_PRICE_UNITS = ['g', 'kg', 'ml', 'l', 'piece', 'packet'] as const;

export interface Vendor {
  _id: string;
  schoolId?: string | null;
  name: string;
  contactPerson?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  status: VendorStatus;
  rating?: number | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface VendorInput {
  name: string;
  contactPerson?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  status: VendorStatus;
  rating?: number | null;
  notes?: string | null;
}

export interface ListVendorsParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  status?: VendorStatus;
}

export interface VendorIngredient {
  _id: string;
  schoolId?: string | null;
  vendor: string;
  ingredient: string;
  price: number;
  unit: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface VendorIngredientInput {
  vendor: string;
  ingredient: string;
  price: number;
  unit: string;
}

export interface InventoryNameOption {
  _id: string;
  name: string;
  unit?: string;
}