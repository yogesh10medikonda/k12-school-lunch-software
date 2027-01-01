import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  CreateFoodWasteInput,
  FoodItemOption,
  FoodWasteAnalytics,
  FoodWasteEntry,
  ListFoodWasteParams,
} from '../types';

export async function listFoodWaste(
  params: ListFoodWasteParams = {}
): Promise<ApiResponse<FoodWasteEntry[]>> {
  const sp = new URLSearchParams();
  if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
  if (params.dateTo) sp.set('dateTo', params.dateTo);
  if (params.mealType) sp.set('mealType', params.mealType);
  if (params.limit !== undefined) sp.set('limit', String(params.limit));

  const qs = sp.toString();
  return apiClient<FoodWasteEntry[]>(qs ? `/food-waste?${qs}` : '/food-waste');
}

export async function createFoodWaste(
  payload: CreateFoodWasteInput
): Promise<ApiResponse<FoodWasteEntry>> {
  return apiClient<FoodWasteEntry>('/food-waste', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getFoodWasteAnalytics(
  days: number = 30
): Promise<ApiResponse<FoodWasteAnalytics>> {
  return apiClient<FoodWasteAnalytics>(`/food-waste/analytics?days=${days}`);
}

export async function deleteFoodWaste(
  id: string
): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>(`/food-waste/${id}`, {
    method: 'DELETE',
  });
}

export async function listFoodItemOptions(): Promise<ApiResponse<FoodItemOption[]>> {
  return apiClient<FoodItemOption[]>('/nutrition/food-items?limit=100');
}