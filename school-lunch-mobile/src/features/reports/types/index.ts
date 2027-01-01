export type ReportPeriod = 'daily' | 'monthly' | 'yearly';

export interface ReportSummaryStats {
  totalStudents: number;
  activeStudents: number;
  allergyStudents: number;
  totalIngredients: number;
  lowStockCount: number;
  expiringCount: number;
  totalMenus: number;
  publishedMenusCount: number;
  totalServingsPlanned: number;
  totalWasted: number;
  totalWasteCost: number;
  overallWasteRate: number;
  totalPurchaseOrders: number;
  pendingPOCount: number;
  totalPOSpend: number;
}

export interface ReportBreakdownRow {
  periodKey: string;
  menusCount: number;
  servingsPlanned: number;
  preparedQty: number;
  wastedQty: number;
  wasteCost: number;
  wasteRate: number;
  poCount: number;
  poSpend: number;
}

export interface ReportSummaryData {
  summary: ReportSummaryStats;
  breakdown: ReportBreakdownRow[];
}