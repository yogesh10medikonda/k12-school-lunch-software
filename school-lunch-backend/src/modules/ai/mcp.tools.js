import { getExpiringIngredients, listIngredients } from '../inventory/inventory.service.js';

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
    return {
      count: result.data.length,
      items: result.data.map((item) => ({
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
};
