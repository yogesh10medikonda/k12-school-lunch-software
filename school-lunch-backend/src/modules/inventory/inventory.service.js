import mongoose from 'mongoose';
import { Ingredient } from './ingredient.model.js';
import { StockMovement } from './stockMovement.model.js';
import { getPagination, getMeta } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { applyTenantScope, toSchoolObjectId } from '../../utils/tenant.js';
import { Vendor } from '../vendors/vendor.model.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function assertValidId(id, label = 'ingredient') {
  if (!OBJECT_ID_RE.test(id)) {
    throw new ApiError(400, `Invalid ${label} ID format`);
  }
}

async function assertVendorInSchool(vendorId, schoolId) {
  if (!vendorId) return;
  assertValidId(String(vendorId), 'vendor');
  const exists = await Vendor.exists(applyTenantScope({ _id: vendorId }, schoolId));
  if (!exists) {
    throw new ApiError(404, 'Vendor not found');
  }
}

/**
 * Compute stockStatus from quantity and minStockLevel.
 * Returns 'Out of Stock' | 'Low Stock' | 'In Stock'.
 */
export function computeStockStatus(quantity, minStockLevel) {
  if (quantity <= 0) return 'Out of Stock';
  if (quantity <= minStockLevel) return 'Low Stock';
  return 'In Stock';
}

/**
 * Compute expiryStatus from expiryDate.
 * Returns 'Valid' | 'Expiring Soon' | 'Expired' | null (no date set).
 */
export function computeExpiryStatus(expiryDate, soonDays = 7) {
  if (!expiryDate) return null;
  const now = new Date();
  const exp = new Date(expiryDate);
  if (exp < now) return 'Expired';
  const msUntil = exp - now;
  const daysUntil = msUntil / (1000 * 60 * 60 * 24);
  if (daysUntil <= soonDays) return 'Expiring Soon';
  return 'Valid';
}

/**
 * Attach computed fields to a plain ingredient object.
 */
function decorate(ing) {
  if (!ing) return ing;
  return {
    ...ing,
    stockStatus: computeStockStatus(ing.quantity, ing.minStockLevel),
    expiryStatus: computeExpiryStatus(ing.expiryDate),
  };
}

// ─── Ingredient CRUD ──────────────────────────────────────────────────────────

export const createIngredient = async (data, schoolId = null) => {
  const { schoolId: _ignored, ...safeData } = data;
  const tenantSchoolId = toSchoolObjectId(schoolId);
  // Case-insensitive duplicate check (Mongo unique index is case-sensitive by default)
  const existing = await Ingredient.findOne(
    applyTenantScope(
      {
        name: { $regex: `^${safeData.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      },
      tenantSchoolId
    )
  ).lean();
  if (existing) {
    throw new ApiError(409, `Ingredient "${safeData.name}" already exists`);
  }

  if (safeData.vendor) {
    await assertVendorInSchool(safeData.vendor, tenantSchoolId);
  }

  const ingredient = await Ingredient.create({ ...safeData, schoolId: tenantSchoolId });
  return decorate(ingredient.toObject ? ingredient.toObject() : ingredient);
};

export const listIngredients = async (query, schoolId = null) => {
  const { page, limit, skip } = getPagination(query.page, query.limit);
  const filter = applyTenantScope({}, schoolId);

  if (query.search) {
    filter.name = { $regex: query.search, $options: 'i' };
  }
  if (query.category) {
    filter.category = { $regex: query.category, $options: 'i' };
  }
  if (query.status) {
    filter.status = query.status;
  }

  // availability filter
  if (query.availability) {
    if (query.availability === 'out_of_stock') {
      filter.quantity = 0;
    } else if (query.availability === 'low_stock') {
      // quantity > 0 AND quantity <= minStockLevel
      // We use an aggregation-like $where alternative via $expr
      filter.$expr = {
        $and: [
          { $gt: ['$quantity', 0] },
          { $lte: ['$quantity', '$minStockLevel'] },
        ],
      };
    } else if (query.availability === 'in_stock') {
      filter.$expr = { $gt: ['$quantity', '$minStockLevel'] };
    }
  }

  // expiry filter
  const now = new Date();
  if (query.expiry) {
    if (query.expiry === 'expired') {
      filter.expiryDate = { $lt: now, $ne: null };
    } else if (query.expiry === 'expiring_soon') {
      const soonDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      filter.expiryDate = { $gte: now, $lte: soonDate };
    } else if (query.expiry === 'valid') {
      const soonDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      filter.$or = [
        { expiryDate: null },
        { expiryDate: { $gt: soonDate } },
      ];
    }
  }

  const sort = {};
  if (query.sort) {
    const field = query.sort.startsWith('-') ? query.sort.slice(1) : query.sort;
    const order = query.sort.startsWith('-') ? -1 : 1;
    sort[field] = order;
  } else {
    sort.createdAt = -1;
  }

  const [ingredients, total] = await Promise.all([
    Ingredient.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Ingredient.countDocuments(filter),
  ]);

  return {
    data: ingredients.map(decorate),
    meta: getMeta(page, limit, total),
  };
};

export const getIngredientById = async (id, schoolId = null) => {
  assertValidId(id);
  const ingredient = await Ingredient.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!ingredient) throw new ApiError(404, 'Ingredient not found');
  return decorate(ingredient);
};

export const updateIngredient = async (id, data, schoolId = null) => {
  assertValidId(id);
  const { schoolId: _ignored, ...safeData } = data;

  const current = await Ingredient.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!current) throw new ApiError(404, 'Ingredient not found');
  const effectiveSchoolId = current.schoolId ?? toSchoolObjectId(schoolId);

  if (safeData.name) {
    const existing = await Ingredient.findOne(
      applyTenantScope(
        {
          name: {
            $regex: `^${safeData.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
            $options: 'i',
          },
          _id: { $ne: id },
        },
        effectiveSchoolId
      )
    ).lean();
    if (existing) {
      throw new ApiError(409, `Ingredient "${safeData.name}" already exists`);
    }
  }

  if (safeData.vendor) {
    await assertVendorInSchool(safeData.vendor, effectiveSchoolId);
  }

  const ingredient = await Ingredient.findOneAndUpdate(
    applyTenantScope({ _id: id }, schoolId),
    safeData,
    { returnDocument: 'after', runValidators: true }
  ).lean();
  if (!ingredient) throw new ApiError(404, 'Ingredient not found');
  return decorate(ingredient);
};

export const deleteIngredient = async (id, schoolId = null) => {
  assertValidId(id);

  const ingredient = await Ingredient.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!ingredient) throw new ApiError(404, 'Ingredient not found');

  const effectiveSchoolId = ingredient.schoolId ?? toSchoolObjectId(schoolId);
  const movementCount = await StockMovement.countDocuments(
    applyTenantScope({ ingredient: id }, effectiveSchoolId)
  );
  if (movementCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete "${ingredient.name}" because it has ${movementCount} stock movement record(s). ` +
        'Set the ingredient to Inactive instead.'
    );
  }

  await Ingredient.findOneAndDelete(applyTenantScope({ _id: id }, schoolId));
  return ingredient;
};

// ─── Stock movements ──────────────────────────────────────────────────────────

/**
 * Stock-in: add quantity unconditionally, record the movement.
 * Uses two-step (fetch quantityBefore → $inc) with movement rollback on failure.
 */
export const stockIn = async (id, { quantity, reason, reference }, schoolId = null) => {
  assertValidId(id);
  if (quantity <= 0) throw new ApiError(400, 'Quantity must be greater than zero');

  const ingredient = await Ingredient.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!ingredient) throw new ApiError(404, 'Ingredient not found');

  const effectiveSchoolId = ingredient.schoolId ?? toSchoolObjectId(schoolId);
  const quantityBefore = ingredient.quantity;
  const quantityAfter = quantityBefore + quantity;

  // Atomically increment quantity
  const updated = await Ingredient.findOneAndUpdate(
    applyTenantScope({ _id: id }, schoolId),
    { $inc: { quantity } },
    { returnDocument: 'after' }
  ).lean();

  // Record movement; if it fails, roll back the increment
  let movement;
  try {
    movement = await StockMovement.create({
      schoolId: effectiveSchoolId,
      ingredient: id,
      type: 'IN',
      quantity,
      quantityBefore,
      quantityAfter,
      reason: reason || '',
      reference: reference || null,
    });
  } catch (movErr) {
    // Roll back
    await Ingredient.findOneAndUpdate(
      applyTenantScope({ _id: id }, schoolId),
      { $inc: { quantity: -quantity } }
    );
    throw movErr;
  }

  return {
    ingredient: decorate(updated),
    movement: movement.toObject ? movement.toObject() : movement,
  };
};

/**
 * Stock-out: atomic conditional decrement so stock cannot go negative.
 * Uses a filter { _id, quantity: { $gte: requested } } + $inc to prevent race
 * conditions with concurrent requests.
 */
export const stockOut = async (id, { quantity, reason, reference }, schoolId = null) => {
  assertValidId(id);
  if (quantity <= 0) throw new ApiError(400, 'Quantity must be greater than zero');

  // Read current ingredient to get quantityBefore (and validate existence)
  const current = await Ingredient.findOne(applyTenantScope({ _id: id }, schoolId)).lean();
  if (!current) throw new ApiError(404, 'Ingredient not found');

  const effectiveSchoolId = current.schoolId ?? toSchoolObjectId(schoolId);
  const quantityBefore = current.quantity;

  // Atomic conditional decrement: only succeeds if quantity >= requested
  const updated = await Ingredient.findOneAndUpdate(
    applyTenantScope({ _id: id, quantity: { $gte: quantity } }, schoolId),
    { $inc: { quantity: -quantity } },
    { returnDocument: 'after' }
  ).lean();

  if (!updated) {
    throw new ApiError(
      409,
      `Insufficient stock. Available: ${quantityBefore} ${current.unit}, ` +
        `requested: ${quantity} ${current.unit}.`
    );
  }

  const quantityAfter = updated.quantity;

  // Record movement; roll back on failure
  let movement;
  try {
    movement = await StockMovement.create({
      schoolId: effectiveSchoolId,
      ingredient: id,
      type: 'OUT',
      quantity,
      quantityBefore,
      quantityAfter,
      reason: reason || '',
      reference: reference || null,
    });
  } catch (movErr) {
    // Roll back the decrement
    await Ingredient.findOneAndUpdate(
      applyTenantScope({ _id: id }, schoolId),
      { $inc: { quantity } }
    );
    throw movErr;
  }

  return {
    ingredient: decorate(updated),
    movement: movement.toObject ? movement.toObject() : movement,
  };
};

export const listMovements = async (ingredientId, query, schoolId = null) => {
  assertValidId(ingredientId);

  const ingredient = await Ingredient.findOne(
    applyTenantScope({ _id: ingredientId }, schoolId)
  ).lean();
  if (!ingredient) throw new ApiError(404, 'Ingredient not found');

  const effectiveSchoolId = ingredient.schoolId ?? toSchoolObjectId(schoolId);
  const movementFilter = applyTenantScope({ ingredient: ingredientId }, effectiveSchoolId);
  const { page, limit, skip } = getPagination(query.page, query.limit);

  const [movements, total] = await Promise.all([
    StockMovement.find(movementFilter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StockMovement.countDocuments(movementFilter),
  ]);

  return {
    data: movements,
    meta: getMeta(page, limit, total),
  };
};

// ─── Alerts ───────────────────────────────────────────────────────────────────

export const getAlerts = async (days = 7, schoolId = null) => {
  const daysNum = Math.max(Number(days) || 7, 0);
  const now = new Date();
  const soonDate = new Date(now.getTime() + daysNum * 24 * 60 * 60 * 1000);

  const [lowStock, expired, expiringSoon] = await Promise.all([
    // Low stock: quantity > 0 but <= minStockLevel, or quantity === 0
    Ingredient.find(
      applyTenantScope(
        {
          status: 'Active',
          $expr: { $lte: ['$quantity', '$minStockLevel'] },
        },
        schoolId
      )
    )
      .sort({ quantity: 1 })
      .lean(),

    // Expired
    Ingredient.find(
      applyTenantScope(
        {
          status: 'Active',
          expiryDate: { $lt: now, $ne: null },
        },
        schoolId
      )
    )
      .sort({ expiryDate: 1 })
      .lean(),

    // Expiring soon (within N days, not yet expired)
    Ingredient.find(
      applyTenantScope(
        {
          status: 'Active',
          expiryDate: { $gte: now, $lte: soonDate },
        },
        schoolId
      )
    )
      .sort({ expiryDate: 1 })
      .lean(),
  ]);

  return {
    lowStock: lowStock.map(decorate),
    expired: expired.map(decorate),
    expiringSoon: expiringSoon.map(decorate),
    expiryWindowDays: daysNum,
  };
};

// ─── Availability check ───────────────────────────────────────────────────────

export const checkAvailability = async (items, schoolId = null) => {
  const ids = items.map((item) => item.ingredientId);

  // Validate all IDs
  for (const id of ids) {
    assertValidId(id, 'ingredient');
  }

  const ingredients = await Ingredient.find(applyTenantScope({ _id: { $in: ids } }, schoolId))
    .select('_id name quantity unit')
    .lean();

  const ingredientMap = new Map(ingredients.map((i) => [String(i._id), i]));

  const results = items.map(({ ingredientId, requiredQuantity }) => {
    const ing = ingredientMap.get(ingredientId);
    if (!ing) {
      return {
        ingredientId,
        name: null,
        available: 0,
        required: requiredQuantity,
        missing: requiredQuantity,
        sufficient: false,
        found: false,
      };
    }
    const available = ing.quantity;
    const missing = Math.max(0, requiredQuantity - available);
    return {
      ingredientId,
      name: ing.name,
      unit: ing.unit,
      available,
      required: requiredQuantity,
      missing,
      sufficient: available >= requiredQuantity,
      found: true,
    };
  });

  const allSufficient = results.every((r) => r.sufficient);

  return { allSufficient, results };
};

// ─── Expiring ingredients (FEFO / AI Food Waste Prevention) ───────────────────

export const getExpiringIngredients = async (days = 3, schoolId = null) => {
  const daysNum = Math.max(Number(days) || 3, 0);
  const now = new Date();
  const cutoff = new Date(now.getTime() + daysNum * 24 * 60 * 60 * 1000);

  const ingredients = await Ingredient.find(
    applyTenantScope(
      {
        status: 'Active',
        $or: [
          {
            batches: {
              $elemMatch: {
                quantity: { $gt: 0 },
                expiryDate: { $gte: now, $lte: cutoff },
              },
            },
          },
          {
            expiryDate: { $gte: now, $lte: cutoff },
          },
        ],
      },
      schoolId
    )
  )
    .select('_id name category unit quantity minStockLevel expiryDate batches')
    .lean();

  const items = ingredients
    .map((ing) => {
      const expiringBatches = (ing.batches || [])
        .filter(
          (b) =>
            b.quantity > 0 &&
            new Date(b.expiryDate) >= now &&
            new Date(b.expiryDate) <= cutoff
        )
        .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

      const earliestBatchDate = expiringBatches[0]?.expiryDate ?? null;
      const earliestExpiry = earliestBatchDate || ing.expiryDate;

      const quantityAtRisk =
        expiringBatches.length > 0
          ? expiringBatches.reduce((sum, b) => sum + b.quantity, 0)
          : ing.quantity;

      const daysLeft = Math.max(
        0,
        Math.ceil(
          (new Date(earliestExpiry) - now) / (1000 * 60 * 60 * 24)
        )
      );

      return {
        ingredientId: ing._id,
        name: ing.name,
        category: ing.category,
        unit: ing.unit,
        totalQuantity: ing.quantity,
        quantityAtRisk,
        earliestExpiry,
        daysLeft,
        expiringBatches,
      };
    })
    .sort(
      (a, b) =>
        new Date(a.earliestExpiry) - new Date(b.earliestExpiry)
    );

  return {
    windowDays: daysNum,
    count: items.length,
    items,
  };
};
