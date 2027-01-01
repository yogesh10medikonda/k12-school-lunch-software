export type MealType = 'Breakfast' | 'Lunch' | 'Snack';
export type MenuStatus = 'Draft' | 'Published' | 'Completed';

export const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snack'];
export const MENU_STATUSES: MenuStatus[] = ['Draft', 'Published', 'Completed'];

export interface PopulatedRef {
  _id: string;
  name?: string;
  unit?: string;
  servingUnit?: string;
}

export interface MenuIngredientLine {
  ingredient: string | PopulatedRef;
  quantityPerServing: number;
  unit: string;
}

export interface MenuItemEntry {
  foodItem: string | PopulatedRef;
  servingSize: number;
  ingredients?: MenuIngredientLine[];
}

export interface MenuRecord {
  _id: string;
  date: string;
  mealType: MealType;
  expectedServings: number;
  status: MenuStatus;
  publishedAt?: string | null;
  completedAt?: string | null;
  items: MenuItemEntry[];
  createdAt?: string;
  updatedAt?: string;
}

export interface MenuIngredientLineInput {
  ingredient: string;
  quantityPerServing: number;
  unit: string;
}

export interface MenuItemInput {
  foodItem: string;
  servingSize: number;
  ingredients?: MenuIngredientLineInput[];
}

export interface MenuInput {
  date: string;
  mealType: MealType;
  expectedServings: number;
  items?: MenuItemInput[];
  confirmPublishedEdit?: boolean;
}

export interface CalendarMenuEntry {
  _id: string;
  mealType: MealType;
  status: MenuStatus;
  expectedServings: number;
  foodItems: string[];
}

export type GroupedMenusByMeal = Record<MealType, CalendarMenuEntry[]>;

export interface DailyMenusResponse {
  date: string;
  menus: GroupedMenusByMeal;
}

export interface WeeklyMenuDay {
  date: string;
  menus: GroupedMenusByMeal;
}

export interface WeeklyMenusResponse {
  start: string;
  days: WeeklyMenuDay[];
}

export interface MenuRequirementItem {
  ingredientId: string;
  name: string;
  unit: string | null;
  required: number;
  available: number;
  missing: number;
  sufficient: boolean;
}

export interface MenuRequirementsResponse {
  menuId: string;
  expectedServings: number;
  requirements: MenuRequirementItem[];
  summary: {
    totalIngredients: number;
    insufficientCount: number;
    allSufficient: boolean;
  };
}

export interface NutrientTotals {
  calories: number;
  protein: number;
  carbohydrates: number;
  fats: number;
  fibre: number;
  vitamins?: Record<string, number>;
  minerals?: Record<string, number>;
}

export interface MenuNutritionResponse {
  menuId: string;
  perServing: NutrientTotals;
  total: NutrientTotals;
}

export interface FoodItemOption {
  _id: string;
  name: string;
  servingSize: number;
  servingUnit: string;
  calories?: number;
}
