
import { Ingredient } from '../inventory/ingredient.model.js';
import { StockMovement } from '../inventory/stockMovement.model.js';
import { VendorIngredient } from '../vendors/vendorIngredient.model.js';
import { PurchaseOrder } from '../purchase-orders/purchaseOrder.model.js';
import { applyTenantScope } from '../../utils/tenant.js';

function toBaseUnitPrice(price, quoteUnit, baseUnit) {
  const p = Number(price) || 0;
  const q = String(quoteUnit || '').trim().toLowerCase();
  const b = String(baseUnit || '').trim().toLowerCase();

  if (q === b) return p;
  if (q === 'kg' && b === 'g') return p / 1000;
  if (q === 'g' && b === 'kg') return p * 1000;

  if (['l', 'ltr', 'liter', 'litre'].includes(q) && b === 'ml') {
    return p / 1000;
  }

  if (q === 'ml' && ['l', 'ltr', 'liter', 'litre'].includes(b)) {
    return p * 1000;
  }

  return p;
}

/**
 * Predictive inventory & smart purchase engine:
 * - Calculates avg daily burn rate from OUT stock movements.
 * - Forecasts days until stockout and flags shortage risk.
 * - Compares vendor prices using normalized ingredient names.
 * - Converts vendor prices into ingredient base units.
 * - Accounts for open PO quantities (Draft / Pending / Ordered).
 */
export async function getPredictiveInventory({
  lookbackDays = 30,
  targetCoverDays = 14,
  schoolId = null,
} = {}) {
  const days = Math.min(Math.max(Number(lookbackDays) || 30, 1), 180);
  const coverDays = Math.min(
    Math.max(Number(targetCoverDays) || 14, 1),
    90
  );

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);
  since.setUTCHours(0, 0, 0, 0);

  const [ingredients, outMovements, vendorCatalog, openPOs] =
    await Promise.all([
      Ingredient.find(applyTenantScope({ status: 'Active' }, schoolId))
        .populate('vendor', 'name')
        .sort({ name: 1 })
        .lean(),

      StockMovement.find(
        applyTenantScope(
          {
            type: 'OUT',
            createdAt: { $gte: since },
          },
          schoolId
        )
      )
        .select('ingredient quantity createdAt')
        .lean(),

      VendorIngredient.find(applyTenantScope({}, schoolId))
        .populate('vendor', 'name')
        .lean(),

      PurchaseOrder.find(
        applyTenantScope(
          {
            status: { $in: ['Draft', 'Pending', 'Ordered'] },
          },
          schoolId
        )
      )
        .select('poNumber status items expectedDelivery')
        .lean(),
    ]);

  // 1. Aggregate total OUT usage per ingredient
  const usageMap = new Map();

  for (const movement of outMovements) {
    const key = String(movement.ingredient);

    usageMap.set(
      key,
      (usageMap.get(key) || 0) + (Number(movement.quantity) || 0)
    );
  }

  // 2. Group vendor quotes by normalized ingredient name
  const quoteMap = new Map();

  for (const quote of vendorCatalog) {
    const normalizedName = String(quote.ingredient || '')
      .trim()
      .toLowerCase();

    if (!normalizedName) continue;

    const quoteKey = `${quote.schoolId ? String(quote.schoolId) : 'none'}::${normalizedName}`;
    const list = quoteMap.get(quoteKey) || [];

    list.push({
      vendorId: quote.vendor?._id || quote.vendor,
      vendorName: quote.vendor?.name || 'Unknown Vendor',
      price: Number(quote.price) || 0,
      unit: quote.unit,
    });

    quoteMap.set(quoteKey, list);
  }

  // 3. Aggregate incoming quantity from open purchase orders
  const incomingMap = new Map();

  for (const po of openPOs) {
    for (const item of po.items || []) {
      const key = String(item.ingredient);

      incomingMap.set(
        key,
        (incomingMap.get(key) || 0) +
          (Number(item.quantityOrdered) || 0)
      );
    }
  }

  let totalEstimatedReorderCost = 0;
  let potentialSavings = 0;

  // 4. Calculate predictive inventory for every ingredient
  const items = ingredients.map((ing) => {
    const id = String(ing._id);

    const onHand = Number(ing.quantity) || 0;
    const minStock = Number(ing.minStockLevel) || 0;

    const totalOut = usageMap.get(id) || 0;

    const avgDailyUsage = Number((totalOut / days).toFixed(2));

    const incomingQty = incomingMap.get(id) || 0;
    const effectiveStock = onHand + incomingQty;

    const daysRemaining =
      avgDailyUsage > 0
        ? Number((onHand / avgDailyUsage).toFixed(1))
        : null;

    // Recommended order quantity
    const neededForCover =
      avgDailyUsage > 0
        ? Math.ceil(avgDailyUsage * coverDays)
        : minStock;

    const targetLevel = Math.max(minStock, neededForCover);

    const suggestedOrderQty = Math.max(
      0,
      Math.ceil(targetLevel - effectiveStock)
    );

    // Risk classification
    let riskLevel = 'Healthy';

    if (
      onHand <= 0 ||
      (daysRemaining !== null && daysRemaining <= 3)
    ) {
      riskLevel = 'Critical';
    } else if (
      onHand <= minStock ||
      (daysRemaining !== null && daysRemaining <= 7)
    ) {
      riskLevel = 'Low';
    } else if (
      daysRemaining !== null &&
      daysRemaining <= 14
    ) {
      riskLevel = 'Watch';
    }

    // 5. Find vendor quotes for this ingredient
    const ingQuoteKey = `${ing.schoolId ? String(ing.schoolId) : 'none'}::${String(ing.name || '').trim().toLowerCase()}`;
    const vendorQuotes = quoteMap.get(ingQuoteKey) || [];

    // Convert every quote to the ingredient's base unit
    const normalizedQuotes = vendorQuotes.map((vendor) => ({
      ...vendor,
      baseUnitPrice: toBaseUnitPrice(
        vendor.price,
        vendor.unit,
        ing.unit
      ),
    }));

    // Sort using normalized prices, not raw prices
    normalizedQuotes.sort(
      (a, b) => a.baseUnitPrice - b.baseUnitPrice
    );

    const bestVendor = normalizedQuotes[0] || null;

    const highestVendor =
      normalizedQuotes.length > 1
        ? normalizedQuotes[normalizedQuotes.length - 1]
        : null;

    const bestBasePrice = bestVendor
      ? bestVendor.baseUnitPrice
      : 0;

    const highestBasePrice = highestVendor
      ? highestVendor.baseUnitPrice
      : 0;

    // 6. Estimated reorder cost
    const estimatedOrderCost =
      bestVendor && suggestedOrderQty > 0
        ? Number(
            (suggestedOrderQty * bestBasePrice).toFixed(2)
          )
        : 0;

    // 7. Potential savings
    const unitSavings =
      bestVendor && highestVendor
        ? highestBasePrice - bestBasePrice
        : 0;

    const itemSavings =
      suggestedOrderQty > 0 && unitSavings > 0
        ? Number(
            (suggestedOrderQty * unitSavings).toFixed(2)
          )
        : 0;

    totalEstimatedReorderCost += estimatedOrderCost;
    potentialSavings += itemSavings;

    return {
      ingredientId: id,
      name: ing.name,
      category: ing.category || 'Uncategorized',
      unit: ing.unit,

      onHand,
      minStockLevel: minStock,
      incomingQty,
      avgDailyUsage,
      totalOutInPeriod: Number(totalOut.toFixed(2)),
      daysRemaining,

      suggestedOrderQty,
      riskLevel,

      preferredVendor: ing.vendor?.name || null,

      bestVendor: bestVendor
        ? {
            vendorId: bestVendor.vendorId,
            vendorName: bestVendor.vendorName,
            price: bestVendor.price,
            unit: bestVendor.unit,
            baseUnitPrice: bestVendor.baseUnitPrice,
          }
        : null,

      vendorQuotes: normalizedQuotes,

      estimatedOrderCost,
      potentialSavings: itemSavings,
    };
  });

  // 8. Prioritize Critical -> Low -> Watch -> Healthy
  const rank = {
    Critical: 0,
    Low: 1,
    Watch: 2,
    Healthy: 3,
  };

  items.sort((a, b) => {
    if (rank[a.riskLevel] !== rank[b.riskLevel]) {
      return rank[a.riskLevel] - rank[b.riskLevel];
    }

    if (
      a.daysRemaining !== null &&
      b.daysRemaining !== null
    ) {
      return a.daysRemaining - b.daysRemaining;
    }

    if (a.daysRemaining !== null) return -1;
    if (b.daysRemaining !== null) return 1;

    return b.suggestedOrderQty - a.suggestedOrderQty;
  });

  // 9. Summary
  const summary = {
    totalIngredients: items.length,

    criticalCount: items.filter(
      (item) => item.riskLevel === 'Critical'
    ).length,

    lowCount: items.filter(
      (item) => item.riskLevel === 'Low'
    ).length,

    watchCount: items.filter(
      (item) => item.riskLevel === 'Watch'
    ).length,

    healthyCount: items.filter(
      (item) => item.riskLevel === 'Healthy'
    ).length,

    reorderItemCount: items.filter(
      (item) => item.suggestedOrderQty > 0
    ).length,

    totalEstimatedReorderCost: Number(
      totalEstimatedReorderCost.toFixed(2)
    ),

    potentialSavings: Number(
      potentialSavings.toFixed(2)
    ),

    lookbackDays: days,
    targetCoverDays: coverDays,
  };

  return {
    summary,
    items,
  };
}
