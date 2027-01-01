import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  DailyMenusResponse,
  FoodItemOption,
  MealType,
  MenuInput,
  MenuNutritionResponse,
  MenuRecord,
  MenuRequirementsResponse,
  MenuStatus,
  WeeklyMenusResponse,
} from '@/features/menus/types';

export interface ListMenusParams {
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  mealType?: MealType;
  status?: MenuStatus;
}

export async function listMenus(
  params: ListMenusParams = {}
): Promise<ApiResponse<MenuRecord[]>> {
  const sp = new URLSearchParams();
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.limit !== undefined) sp.set('limit', String(params.limit));
  if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
  if (params.dateTo) sp.set('dateTo', params.dateTo);
  if (params.mealType) sp.set('mealType', params.mealType);
  if (params.status) sp.set('status', params.status);

  const qs = sp.toString();
  return apiClient<MenuRecord[]>(qs ? `/menus?${qs}` : '/menus');
}

export async function getDailyMenus(
  date: string
): Promise<ApiResponse<DailyMenusResponse>> {
  return apiClient<DailyMenusResponse>(
    `/menus/daily?date=${encodeURIComponent(date)}`
  );
}

export async function getWeeklyMenus(
  start: string
): Promise<ApiResponse<WeeklyMenusResponse>> {
  return apiClient<WeeklyMenusResponse>(
    `/menus/weekly?start=${encodeURIComponent(start)}`
  );
}

export async function getMenuById(id: string): Promise<ApiResponse<MenuRecord>> {
  return apiClient<MenuRecord>(`/menus/${id}`);
}

export async function getMenuRequirements(
  id: string
): Promise<ApiResponse<MenuRequirementsResponse>> {
  return apiClient<MenuRequirementsResponse>(`/menus/${id}/requirements`);
}

export async function getMenuNutrition(
  id: string,
  guidelineId?: string
): Promise<ApiResponse<MenuNutritionResponse>> {
  const qs = guidelineId
    ? `?guidelineId=${encodeURIComponent(guidelineId)}`
    : '';
  return apiClient<MenuNutritionResponse>(`/menus/${id}/nutrition${qs}`);
}

export async function createMenu(
  payload: MenuInput
): Promise<ApiResponse<MenuRecord>> {
  return apiClient<MenuRecord>('/menus', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMenu(
  id: string,
  payload: Partial<MenuInput>
): Promise<ApiResponse<MenuRecord>> {
  return apiClient<MenuRecord>(`/menus/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteMenu(id: string): Promise<ApiResponse<unknown>> {
  return apiClient<unknown>(`/menus/${id}`, {
    method: 'DELETE',
  });
}

export async function duplicateMenu(
  id: string,
  date?: string
): Promise<ApiResponse<MenuRecord>> {
  return apiClient<MenuRecord>(`/menus/${id}/duplicate`, {
    method: 'POST',
    body: JSON.stringify(date ? { date } : {}),
  });
}

export async function publishMenu(
  id: string
): Promise<ApiResponse<MenuRecord>> {
  return apiClient<MenuRecord>(`/menus/${id}/publish`, {
    method: 'POST',
  });
}

export async function completeMenu(
  id: string
): Promise<ApiResponse<MenuRecord>> {
  return apiClient<MenuRecord>(`/menus/${id}/complete`, {
    method: 'POST',
  });
}

export async function listFoodItems(): Promise<ApiResponse<FoodItemOption[]>> {
  return apiClient<FoodItemOption[]>('/nutrition/food-items?limit=100');
}
