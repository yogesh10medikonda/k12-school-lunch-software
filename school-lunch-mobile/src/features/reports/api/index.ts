import { apiClient, ApiResponse } from '@/lib/api/client';
import type { ReportPeriod, ReportSummaryData } from '../types';

export async function getReportSummary(params: {
  period: ReportPeriod;
  year: number;
  month?: number;
}): Promise<ApiResponse<ReportSummaryData>> {
  const sp = new URLSearchParams({
    period: params.period,
    year: String(params.year),
  });
  if (params.period === 'daily' && params.month !== undefined) {
    sp.set('month', String(params.month));
  }
  return apiClient<ReportSummaryData>(`/reports/summary?${sp.toString()}`);
}