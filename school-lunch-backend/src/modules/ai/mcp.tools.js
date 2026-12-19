import { getExpiringIngredients, listIngredients } from '../inventory/inventory.service.js';
import { listStudents } from '../students/student.service.js';
import { getWeeklyMenus } from '../menus/menu.service.js';
import { listNutritionGuidelines } from '../nutrition/nutrition.service.js';

/**
 * MCP-style read-only tool registry for NutriKitchen AI.
 * Each tool returns structured data from MongoDB services.
 */
export const mcpTools = {
  async get_expiring_ingredients({ days = 7 } = {}) {
    return getExpiringIngredients(days);
  },

  async get_inventory({ limit = 50 } = {}) {
    const result = await listIngredients({ page: 1, limit });
    const items = Array.isArray(result) ? result : result.data || [];
    return {
      count: items.length,
      items: items.map((item) => ({
        id: item._id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        quantity: item.quantity,
        minStockLevel: item.minStockLevel,
        stockStatus: item.stockStatus,
        expiryDate: item.expiryDate,
      })),
    };
  },

  async get_student_count({ limit = 200 } = {}) {
    const result = await listStudents({ page: 1, limit });
    const students = Array.isArray(result) ? result : result.data || [];
    const totalStudents = result?.pagination?.total ?? result?.total ?? students.length;

    const allergenCounts = {};
    let dietaryRestrictionsCount = 0;

    for (const s of students) {
      const allergies = Array.isArray(s.allergies) ? s.allergies : [];
      if (allergies.length > 0 || (Array.isArray(s.dietaryPreferences) && s.dietaryPreferences.length > 0)) {
        dietaryRestrictionsCount += 1;
      }
      for (const allergy of allergies) {
        const key = String(allergy).trim().toLowerCase();
        if (key) allergenCounts[key] = (allergenCounts[key] || 0) + 1;
      }
    }

    return {
      totalStudents,
      sampledCount: students.length,
      studentsWithAllergiesOrDietaryNotes: dietaryRestrictionsCount,
      allergenCounts,
    };
  },

  async get_upcoming_menus({ startDate } = {}) {
    const startStr = startDate || new Date().toISOString().split('T')[0];
    const result = await getWeeklyMenus(startStr);
    return {
      startDate: startStr,
      menus: result,
    };
  },

  async get_nutrition_guidelines({ limit = 20 } = {}) {
    const result = await listNutritionGuidelines({ page: 1, limit });
    const guidelines = Array.isArray(result) ? result : result.data || [];
    return {
      count: guidelines.length,
      guidelines,
    };
  },
};
