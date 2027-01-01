import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  ChatApiData,
  ChatHistoryItem,
  GenerateWastePlanResult,
  PredictiveInventoryData,
  Recommendation,
  RecommendationStatus,
} from '../types';

export async function sendAssistantMessage(
  message: string,
  history: ChatHistoryItem[] = []
): Promise<ApiResponse<ChatApiData>> {
  return apiClient<ChatApiData>('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message, history }),
  });
}

export async function listRecommendations(
  status?: RecommendationStatus
): Promise<ApiResponse<Recommendation[]>> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiClient<Recommendation[]>(`/ai/recommendations${qs}`);
}

export async function generateWastePlan(
  days = 7
): Promise<ApiResponse<GenerateWastePlanResult>> {
  return apiClient<GenerateWastePlanResult>('/ai/generate-waste-plan', {
    method: 'POST',
    body: JSON.stringify({ days }),
  });
}

export async function updateRecommendationStatus(
  id: string,
  status: RecommendationStatus
): Promise<ApiResponse<Recommendation>> {
  return apiClient<Recommendation>(`/ai/recommendations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function getPredictiveInventory(params?: {
  lookbackDays?: number;
  targetCoverDays?: number;
}): Promise<ApiResponse<PredictiveInventoryData>> {
  const sp = new URLSearchParams();
  if (params?.lookbackDays !== undefined) {
    sp.set('lookbackDays', String(params.lookbackDays));
  }
  if (params?.targetCoverDays !== undefined) {
    sp.set('targetCoverDays', String(params.targetCoverDays));
  }
  const qs = sp.toString();
  return apiClient<PredictiveInventoryData>(
    qs ? `/ai/predictive-inventory?${qs}` : '/ai/predictive-inventory'
  );
}