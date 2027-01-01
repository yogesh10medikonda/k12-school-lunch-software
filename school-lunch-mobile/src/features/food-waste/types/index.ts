export type WasteMealType = 'Breakfast' | 'Lunch' | 'Snack';

export type WasteUnit = 'g' | 'ml' | 'piece' | 'servings';

export type WasteReason =
  | 'Overproduction'
  | 'Plate Waste'
  | 'Spoilage / Expired'
  | 'Preparation Trim'
  | 'Quality Issue'
  | 'Other';

export const WASTE_MEAL_TYPES: WasteMealType[] = ['Breakfast', 'Lunch', 'Snack'];

export const WASTE_UNITS: WasteUnit[] = ['g', 'ml', 'piece', 'servings'];

export const WASTE_REASONS: WasteReason[] = [
  'Overproduction',
  'Plate Waste',
  'Spoilage / Expired',
  'Preparation Trim',
  'Quality Issue',
  'Other',
];

export interface FoodWasteEntry {
  _id: string;
  schoolId?: string | null;
  date: string;
  mealType: WasteMealType;
  foodName: string;
  foodItem?: string | null;
  preparedQty: number;
  servedQty: number;
  wastedQty: number;
  unit: WasteUnit;
  reason: WasteReason;
  estimatedCost: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateFoodWasteInput {
  date: string;
  mealType: WasteMealType;
  foodName: string;
  foodItem?: string | null;
  preparedQty: number;
  servedQty: number;
  wastedQty: number;
  unit: WasteUnit;
  reason: WasteReason;
  estimatedCost: number;
  notes?: string;
}

export interface ListFoodWasteParams {
  dateFrom?: string;
  dateTo?: string;
  mealType?: WasteMealType;
  limit?: number;
}

export interface WasteSummary {
  entryCount: number;
  totalPrepared: number;
  totalServed: number;
  totalWasted: number;
  totalCost: number;
  wasteRate: number;
  consumptionRate: number;
}

export interface WasteDailyPoint {
  date: string;
  prepared: number;
  served: number;
  wasted: number;
  cost: number;
}

export interface TopWastedFood {
  foodName: string;
  wastedQty: number;
  cost: number;
  occurrences: number;
  unit: WasteUnit | string;
}

export interface WasteByReason {
  reason: WasteReason | string;
  wastedQty: number;
  cost: number;
  count: number;
}

export interface WasteByMealType {
  mealType: WasteMealType | string;
  prepared: number;
  served: number;
  wasted: number;
  cost: number;
}

export interface FoodWasteAnalytics {
  days: number;
  summary: WasteSummary;
  comparison: {
    wasteChangePct: number;
    costChangePct: number;
    previousSummary: WasteSummary;
  };
  dailyTrend: WasteDailyPoint[];
  topWastedFoods: TopWastedFood[];
  byReason: WasteByReason[];
  byMealType: WasteByMealType[];
}

export interface FoodItemOption {
  _id: string;
  name: string;
  category?: string;
  servingSize?: number;
  servingUnit?: string;
}