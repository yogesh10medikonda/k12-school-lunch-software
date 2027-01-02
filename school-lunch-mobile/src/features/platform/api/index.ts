import { apiClient, ApiResponse } from '@/lib/api/client';
import type {
  AdminAnalyticsSummary,
  FeedbackItem,
  FeedbackStatus,
} from '../types';

export async function getAdminAnalyticsSummary(
  days: number
): Promise<ApiResponse<AdminAnalyticsSummary>> {
  return apiClient<AdminAnalyticsSummary>(
    `/analytics/admin-summary?days=${encodeURIComponent(String(days))}`
  );
}

export async function listFeedback(): Promise<ApiResponse<FeedbackItem[]>> {
  return apiClient<FeedbackItem[]>('/feedback');
}

export async function updateFeedbackStatus(
  id: string,
  status: FeedbackStatus
): Promise<ApiResponse<FeedbackItem>> {
  return apiClient<FeedbackItem>(`/feedback/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}