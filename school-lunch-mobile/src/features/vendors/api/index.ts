import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  InventoryNameOption,
  ListVendorsParams,
  Vendor,
  VendorIngredient,
  VendorIngredientInput,
  VendorInput,
} from '../types';

export async function listVendors(
  params: ListVendorsParams = {}
): Promise<ApiResponse<Vendor[]>> {
  const sp = new URLSearchParams();
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.limit !== undefined) sp.set('limit', String(params.limit));
  if (params.search) sp.set('search', params.search);
  if (params.sort) sp.set('sort', params.sort);
  if (params.status) sp.set('status', params.status);

  const qs = sp.toString();
  return apiClient<Vendor[]>(qs ? `/vendors?${qs}` : '/vendors');
}

export async function getVendorById(id: string): Promise<ApiResponse<Vendor>> {
  return apiClient<Vendor>(`/vendors/${id}`);
}

export async function createVendor(
  payload: VendorInput
): Promise<ApiResponse<Vendor>> {
  return apiClient<Vendor>('/vendors', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateVendor(
  id: string,
  payload: Partial<VendorInput>
): Promise<ApiResponse<Vendor>> {
  return apiClient<Vendor>(`/vendors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteVendor(id: string): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>(`/vendors/${id}`, {
    method: 'DELETE',
  });
}

export async function listVendorIngredients(
  vendorId: string
): Promise<ApiResponse<VendorIngredient[]>> {
  return apiClient<VendorIngredient[]>(`/vendors/${vendorId}/ingredients`);
}

export async function upsertVendorIngredient(
  payload: VendorIngredientInput
): Promise<ApiResponse<VendorIngredient>> {
  return apiClient<VendorIngredient>('/vendors/ingredients', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteVendorIngredient(
  ingredientPriceId: string
): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>(`/vendors/ingredients/${ingredientPriceId}`, {
    method: 'DELETE',
  });
}

export async function listInventoryNameOptions(): Promise<ApiResponse<InventoryNameOption[]>> {
  return apiClient<InventoryNameOption[]>('/inventory/ingredients?limit=100');
}