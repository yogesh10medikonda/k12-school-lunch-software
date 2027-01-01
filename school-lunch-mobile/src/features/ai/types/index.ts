export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolsUsed?: string[];
  model?: string;
}

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatApiData {
  reply: string;
  toolsUsed?: string[];
  model?: string;
}

export type RecommendationActionType =
  | 'EXTRA_DISH'
  | 'INGREDIENT_REPLACEMENT'
  | 'PAUSE_PURCHASE'
  | 'USE_IN_MENU';

export type RecommendationStatus = 'Pending' | 'Approved' | 'Dismissed';

export interface Recommendation {
  _id: string;
  schoolId?: string | null;
  ingredientId: string;
  ingredientName: string;
  actionType: RecommendationActionType;
  title: string;
  suggestedAction: string;
  reason: string;
  quantityAtRisk: number;
  unit: string;
  daysLeft: number;
  estimatedSavingsINR: number;
  status: RecommendationStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface GenerateWastePlanResult {
  generatedCount: number;
  windowDays?: number;
  message?: string;
  recommendations: Recommendation[];
}

export type RiskLevel = 'Critical' | 'Low' | 'Watch' | 'Healthy';

export interface VendorQuote {
  vendorId: string;
  vendorName: string;
  price: number;
  unit: string;
  baseUnitPrice: number;
}

export interface PredictiveInventoryItem {
  ingredientId: string;
  name: string;
  category: string;
  unit: string;
  onHand: number;
  minStockLevel: number;
  incomingQty: number;
  avgDailyUsage: number;
  totalOutInPeriod: number;
  daysRemaining: number | null;
  suggestedOrderQty: number;
  riskLevel: RiskLevel;
  preferredVendor: string | null;
  bestVendor: VendorQuote | null;
  vendorQuotes: VendorQuote[];
  estimatedOrderCost: number;
  potentialSavings: number;
}

export interface PredictiveInventorySummary {
  totalIngredients: number;
  criticalCount: number;
  lowCount: number;
  watchCount: number;
  healthyCount: number;
  reorderItemCount: number;
  totalEstimatedReorderCost: number;
  potentialSavings: number;
  lookbackDays: number;
  targetCoverDays: number;
}

export interface PredictiveInventoryData {
  summary: PredictiveInventorySummary;
  items: PredictiveInventoryItem[];
}