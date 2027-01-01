import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  CreatePOInput,
  IngredientOption,
  ListPurchaseOrdersParams,
  POStatus,
  PurchaseOrder,
  VendorOption,
} from '../types';

export async function listPurchaseOrders(
  params: ListPurchaseOrdersParams = {}
): Promise<ApiResponse<PurchaseOrder[]>> {
  const sp = new URLSearchParams();
  if (params.status) sp.set('status', params.status);
  if (params.limit !== undefined) sp.set('limit', String(params.limit));

  const qs = sp.toString();
  return apiClient<PurchaseOrder[]>(qs ? `/purchase-orders?${qs}` : '/purchase-orders');
}

export async function createPurchaseOrder(
  payload: CreatePOInput
): Promise<ApiResponse<PurchaseOrder>> {
  return apiClient<PurchaseOrder>('/purchase-orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePurchaseOrderStatus(
  id: string,
  status: POStatus
): Promise<ApiResponse<PurchaseOrder>> {
  return apiClient<PurchaseOrder>(`/purchase-orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deletePurchaseOrder(
  id: string
): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>(`/purchase-orders/${id}`, {
    method: 'DELETE',
  });
}

export async function listVendorOptions(): Promise<ApiResponse<VendorOption[]>> {
  return apiClient<VendorOption[]>('/vendors?limit=100');
}

export async function listIngredientOptions(): Promise<ApiResponse<IngredientOption[]>> {
  return apiClient<IngredientOption[]>('/inventory/ingredients?limit=100');
}