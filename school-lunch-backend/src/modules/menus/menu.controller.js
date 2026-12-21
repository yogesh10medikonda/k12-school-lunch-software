import mongoose from 'mongoose';
import Menu, { INGREDIENT_MODEL, FOOD_ITEM_MODEL } from './menu.model.js';
import { calculateIngredientNeed, getUnitCategory } from '../../utils/units.js';
import {
  resolveSchoolId,
  getWriteSchoolId,
  applyTenantScope,
  toSchoolObjectId,
} from '../../utils/tenant.js';
import { checkAvailability } from '../inventory/inventory.service.js';
import * as menuService from './menu.service.js';

const httpError = (status, message) => {
  const err = new Error(message);
  err.statusCode = status;
  return err;
};

async function assertReferencesExist(items = [], schoolId = null) {
  const foodIds = [...new Set(items.map((i) => i.foodItem))];
  const ingredientIds = [
    ...new Set(items.flatMap((i) => (i.ingredients ?? []).map((l) => l.ingredient))),
  ];
  if (foodIds.length) {
    const found = await mongoose
      .model(FOOD_ITEM_MODEL)
      .countDocuments(applyTenantScope({ _id: { $in: foodIds } }, schoolId));
    if (found !== foodIds.length) throw httpError(400, 'One or more food items do not exist');
  }
  if (ingredientIds.length) {
    const found = await mongoose
      .model(INGREDIENT_MODEL)
      .countDocuments(applyTenantScope({ _id: { $in: ingredientIds } }, schoolId));
    if (found !== ingredientIds.length) throw httpError(400, 'One or more ingredients do not exist');
  }
}

export const createMenu = async (req, res, next) => {
  try {
    const tenantSchoolId = toSchoolObjectId(getWriteSchoolId(req));
    const { schoolId: _ignored, ...safeBody } = req.body;
    await assertReferencesExist(safeBody.items, tenantSchoolId);
    const menu = await Menu.create({ ...safeBody, schoolId: tenantSchoolId, status: 'Draft' });
    res.status(201).json({ success: true, message: 'Menu created successfully', data: menu });
  } catch (err) {
    next(err);
  }
};

export const listMenus = async (req, res, next) => {
  try {
    const q = req.validatedQuery ?? req.query;
    const filter = applyTenantScope({}, resolveSchoolId(req));
    if (q.mealType) filter.mealType = q.mealType;
    if (q.status) filter.status = q.status;
    if (q.dateFrom || q.dateTo) {
      filter.date = {};
      if (q.dateFrom) filter.date.$gte = q.dateFrom;
      if (q.dateTo) filter.date.$lte = q.dateTo;
    }
    const [data, total] = await Promise.all([
      Menu.find(filter)
        .sort({ date: -1, mealType: 1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Menu.countDocuments(filter),
    ]);
    res.json({
      success: true,
      message: 'Menus retrieved successfully',
      data,
      meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
    });
  } catch (err) {
    next(err);
  }
};

export const getMenu = async (req, res, next) => {
  try {
    const menu = await Menu.findOne(applyTenantScope({ _id: req.params.id }, resolveSchoolId(req)))
      .populate('items.foodItem', 'name')
      .populate('items.ingredients.ingredient', 'name unit');
    if (!menu) throw httpError(404, 'Menu not found');
    res.json({ success: true, message: 'Menu retrieved successfully', data: menu });
  } catch (err) {
    next(err);
  }
};

export const updateMenu = async (req, res, next) => {
  try {
    const schoolId = resolveSchoolId(req);
    const existing = await Menu.findOne(applyTenantScope({ _id: req.params.id }, schoolId)).lean();
    if (!existing) throw httpError(404, 'Menu not found');

    if (existing.status === 'Completed') {
      throw httpError(409, 'Completed menus cannot be edited');
    }

    const { confirmPublishedEdit, schoolId: _ignored, ...updates } = req.body;
    if (existing.status === 'Published' && confirmPublishedEdit !== true) {
      throw httpError(
        409,
        'Confirmation is required to edit a Published menu (confirmPublishedEdit: true)'
      );
    }

    const effectiveSchoolId = existing.schoolId ?? toSchoolObjectId(schoolId);
    if (updates.items) await assertReferencesExist(updates.items, effectiveSchoolId);

    const menu = await Menu.findOneAndUpdate(
      applyTenantScope({ _id: req.params.id }, schoolId),
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    if (!menu) throw httpError(404, 'Menu not found');
    res.json({ success: true, message: 'Menu updated successfully', data: menu });
  } catch (err) {
    next(err);
  }
};

export const deleteMenu = async (req, res, next) => {
  try {
    const schoolId = resolveSchoolId(req);
    const existing = await Menu.findOne(applyTenantScope({ _id: req.params.id }, schoolId)).lean();
    if (!existing) throw httpError(404, 'Menu not found');
    if (existing.status === 'Completed') {
      throw httpError(409, 'Completed menus cannot be deleted');
    }
    await Menu.findOneAndDelete(applyTenantScope({ _id: req.params.id }, schoolId));
    res.json({ success: true, message: 'Menu deleted successfully', data: null });
  } catch (err) {
    next(err);
  }
};

export const duplicateMenu = async (req, res, next) => {
  try {
    const schoolId = resolveSchoolId(req);
    const source = await Menu.findOne(applyTenantScope({ _id: req.params.id }, schoolId)).lean();
    if (!source) throw httpError(404, 'Menu not found');
    const copy = await Menu.create({
      schoolId: source.schoolId ?? toSchoolObjectId(schoolId),
      date: req.body?.date ?? source.date,
      mealType: source.mealType,
      expectedServings: source.expectedServings,
      items: source.items,
      status: 'Draft',
    });
    res.status(201).json({ success: true, message: 'Menu duplicated successfully', data: copy });
  } catch (err) {
    next(err);
  }
};

export const publishMenu = async (req, res, next) => {
  try {
    const schoolId = resolveSchoolId(req);
    const existing = await Menu.findOne(applyTenantScope({ _id: req.params.id }, schoolId)).lean();
    if (!existing) throw httpError(404, 'Menu not found');

    if (existing.status !== 'Draft') {
      throw httpError(409, 'Only Draft menus can be published');
    }
    if (!existing.items || existing.items.length === 0) {
      throw httpError(409, 'Menu must have at least one item before publishing');
    }
    if (existing.items.some((item) => !item.ingredients || item.ingredients.length === 0)) {
      throw httpError(
        409,
        'Every menu item must have at least one ingredient line before publishing'
      );
    }

    const menu = await Menu.findOneAndUpdate(
      applyTenantScope({ _id: req.params.id, status: 'Draft' }, schoolId),
      { $set: { status: 'Published', publishedAt: new Date() } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!menu) throw httpError(409, 'Only Draft menus can be published');

    res.json({ success: true, message: 'Menu published successfully', data: menu });
  } catch (err) {
    next(err);
  }
};

export const getMenuNutrition = async (req, res, next) => {
  try {
    const data = await menuService.getMenuNutrition(req.params.id, req.query.guidelineId, resolveSchoolId(req));
    res.json({ success: true, message: 'Menu nutrition retrieved successfully', data });
  } catch (err) {
    next(err);
  }
};

export const getDailyMenus = async (req, res, next) => {
  try {
    const data = await menuService.getDailyMenus(req.validatedQuery?.date ?? req.query.date, resolveSchoolId(req));
    res.json({ success: true, message: 'Daily menus retrieved successfully', data });
  } catch (err) {
    next(err);
  }
};

export const getWeeklyMenus = async (req, res, next) => {
  try {
    const data = await menuService.getWeeklyMenus(req.validatedQuery?.start ?? req.query.start, resolveSchoolId(req));
    res.json({ success: true, message: 'Weekly menus retrieved successfully', data });
  } catch (err) {
    next(err);
  }
};

export const completeMenu = async (req, res, next) => {
  try {
    const schoolId = resolveSchoolId(req);
    const existing = await Menu.findOne(applyTenantScope({ _id: req.params.id }, schoolId)).lean();
    if (!existing) throw httpError(404, 'Menu not found');

    if (existing.status !== 'Published') {
      throw httpError(409, 'Only Published menus can be completed');
    }

    const menu = await Menu.findOneAndUpdate(
      applyTenantScope({ _id: req.params.id, status: 'Published' }, schoolId),
      { $set: { status: 'Completed', completedAt: new Date() } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!menu) throw httpError(409, 'Only Published menus can be completed');

    res.json({ success: true, message: 'Menu completed successfully', data: menu });
  } catch (err) {
    next(err);
  }
};

const round4 = (n) => Number(Number(n).toFixed(4));

export const getMenuRequirements = async (req, res, next) => {
  try {
    const schoolId = resolveSchoolId(req);
    const menu = await Menu.findOne(applyTenantScope({ _id: req.params.id }, schoolId)).lean();
    if (!menu) throw httpError(404, 'Menu not found');
    const effectiveSchoolId = menu.schoolId ?? toSchoolObjectId(schoolId);

    const lines = (menu.items ?? []).flatMap((item) => item.ingredients ?? []);
    if (lines.length === 0) {
      return res.json({
        success: true,
        message: 'Menu ingredient requirements retrieved successfully',
        data: {
          menuId: menu._id,
          expectedServings: menu.expectedServings,
          requirements: [],
          summary: {
            totalIngredients: 0,
            insufficientCount: 0,
            allSufficient: true,
          },
        },
      });
    }

    const ingredientIds = [...new Set(lines.map((l) => String(l.ingredient)))];
    const ingredientDocs = await mongoose
      .model(INGREDIENT_MODEL)
      .find(applyTenantScope({ _id: { $in: ingredientIds } }, effectiveSchoolId))
      .select('_id name unit')
      .lean();
    const ingredientMap = new Map(ingredientDocs.map((doc) => [String(doc._id), doc]));

    const totalsByIngredient = new Map();

    for (const line of lines) {
      const id = String(line.ingredient);
      const ing = ingredientMap.get(id);
      let convertedQty;

      if (ing) {
        if (getUnitCategory(ing.unit) === 'count' && line.unit !== ing.unit) {
          throw httpError(
            409,
            `Incompatible units for ingredient "${ing.name}": cannot convert "${line.unit}" to "${ing.unit}"`
          );
        }
        try {
          const need = calculateIngredientNeed(
            line.quantityPerServing,
            menu.expectedServings,
            line.unit,
            ing.unit
          );
          convertedQty = need.totalQuantity;
        } catch {
          throw httpError(
            409,
            `Incompatible units for ingredient "${ing.name}": cannot convert "${line.unit}" to "${ing.unit}"`
          );
        }
      } else {
        convertedQty = round4(line.quantityPerServing * menu.expectedServings);
      }

      totalsByIngredient.set(id, round4((totalsByIngredient.get(id) ?? 0) + convertedQty));
    }

    const availabilityInput = [...totalsByIngredient.entries()].map(
      ([ingredientId, requiredQuantity]) => ({
        ingredientId,
        requiredQuantity,
      })
    );

    const availability = await checkAvailability(availabilityInput, effectiveSchoolId);

    const requirements = availability.results.map((r) => {
      const required = round4(r.required);
      const available = round4(r.available);
      const missing = round4(Math.max(required - available, 0));
      return {
        ingredientId: r.ingredientId,
        name: r.name,
        unit: r.unit ?? null,
        required,
        available,
        missing,
        sufficient: available >= required,
      };
    });

    const insufficientCount = requirements.filter((r) => !r.sufficient).length;

    return res.json({
      success: true,
      message: 'Menu ingredient requirements retrieved successfully',
      data: {
        menuId: menu._id,
        expectedServings: menu.expectedServings,
        requirements,
        summary: {
          totalIngredients: requirements.length,
          insufficientCount,
          allSufficient: insufficientCount === 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};