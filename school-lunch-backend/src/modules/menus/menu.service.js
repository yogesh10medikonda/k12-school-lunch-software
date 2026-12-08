import mongoose from 'mongoose';
import { FoodItem } from '../nutrition/foodItem.model.js';
import { NutritionGuideline } from '../nutrition/nutritionGuideline.model.js';
import { convertUnit, getUnitCategory } from '../../utils/units.js';
import { getPagination, getMeta } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

function assertValidId(id, label = 'menu') {
  if (!OBJECT_ID_RE.test(id)) {
    throw new ApiError(400, `Invalid ${label} ID format`);
  }
}

// ─── Menu CRUD ─────────────────────────────────────────────────────────────────

export const createMenu = async (data) => {
  // Check for duplicate (same date and mealType)
  const existing = await Menu.findOne({
    date: new Date(data.date),
    mealType: data.mealType,
  }).lean();
  if (existing) {
    throw new ApiError(409, `Menu for ${data.mealType} on ${data.date} already exists`);
  }

  const menu = await Menu.create(data);
  return menu.toObject ? menu.toObject() : menu;
};

export const listMenus = async (query) => {
  const { page, limit, skip } = getPagination(query.page, query.limit);
  const filter = {};

  if (query.mealType) filter.mealType = query.mealType;
  if (query.status) filter.status = query.status;

  // Date range filter
  if (query.dateFrom || query.dateTo) {
    filter.date = {};
    if (query.dateFrom) filter.date.$gte = new Date(query.dateFrom);
    if (query.dateTo) filter.date.$lte = new Date(query.dateTo);
  }

  const sort = {};
  if (query.sort) {
    const field = query.sort.startsWith('-') ? query.sort.slice(1) : query.sort;
    const order = query.sort.startsWith('-') ? -1 : 1;
    sort[field] = order;
  } else {
    sort.date = -1; // Default: most recent first
  }

  const [menus, total] = await Promise.all([
    Menu.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Menu.countDocuments(filter),
  ]);

  return { data: menus, meta: getMeta(page, limit, total) };
};

export const getMenuById = async (id) => {
  assertValidId(id, 'menu');
  const menu = await Menu.findById(id).lean();
  if (!menu) throw new ApiError(404, 'Menu not found');
  return menu;
};

export const updateMenu = async (id, data) => {
  assertValidId(id, 'menu');

  // If date or mealType is being changed, check for duplicates
  if (data.date || data.mealType) {
    const current = await Menu.findById(id).lean();
    if (!current) throw new ApiError(404, 'Menu not found');

    const newDate = data.date ? new Date(data.date) : current.date;
    const newMealType = data.mealType || current.mealType;

    if (newDate.getTime() !== current.date.getTime() || newMealType !== current.mealType) {
      const existing = await Menu.findOne({
        date: newDate,
        mealType: newMealType,
        _id: { $ne: id },
      }).lean();
      if (existing) {
        throw new ApiError(409, `Menu for ${newMealType} on ${newDate.toISOString().split('T')[0]} already exists`);
      }
    }
  }

  const menu = await Menu.findByIdAndUpdate(id, data, {
    returnDocument: 'after',
    runValidators: true,
  }).lean();
  if (!menu) throw new ApiError(404, 'Menu not found');
  return menu;
};

export const deleteMenu = async (id) => {
  assertValidId(id, 'menu');
  const menu = await Menu.findByIdAndDelete(id).lean();
  if (!menu) throw new ApiError(404, 'Menu not found');
  return menu;
};

// ─── Nutrition ─────────────────────────────────────────────────────────────────
const round2 = (n) => Math.round(n * 100) / 100;

const NUTRIENT_KEYS = ['calories', 'protein', 'carbohydrates', 'fats', 'fibre'];

function checkCompliance(value, limit, name) {
  if (!limit) return { status: 'no_limit', message: 'No limit defined', value };
  if (limit.min !== undefined && value < limit.min) {
    return { status: 'below_minimum', message: `${name} is below minimum (${value.toFixed(2)} < ${limit.min})`, value, min: limit.min, max: limit.max };
  }
  if (limit.max !== undefined && value > limit.max) {
    return { status: 'above_maximum', message: `${name} exceeds maximum (${value.toFixed(2)} > ${limit.max})`, value, min: limit.min, max: limit.max };
  }
  return { status: 'met', message: 'Within limits', value, min: limit.min, max: limit.max };
}

export const getMenuNutrition = async (id, guidelineId) => {
  assertValidId(id, 'menu');
  const menu = await Menu.findById(id).lean();
  if (!menu) throw new ApiError(404, 'Menu not found');

  const items = menu.items ?? [];
  const foodIds = [...new Set(items.map((i) => String(i.foodItem)))];
  const foodDocs = foodIds.length
    ? await FoodItem.find({ _id: { $in: foodIds } }).lean()
    : [];
  const foodMap = new Map(foodDocs.map((f) => [String(f._id), f]));

  const perServing = { calories: 0, protein: 0, carbohydrates: 0, fats: 0, fibre: 0, vitamins: {}, minerals: {} };

  for (const mi of items) {
    const fi = foodMap.get(String(mi.foodItem));
    if (!fi) throw new ApiError(404, `Food item ${mi.foodItem} not found`);
    // portions per student
    let portions;
    try {
      const converted = convertUnit(mi.servingSize, 'g', fi.servingUnit);
      portions = converted / fi.servingSize;
    } catch {
      throw new ApiError(409, `Incompatible units for food item "${fi.name}": cannot convert serving size`);
    }
    perServing.calories += fi.calories * portions;
    perServing.protein += fi.protein * portions;
    perServing.carbohydrates += fi.carbohydrates * portions;
    perServing.fats += fi.fats * portions;
    perServing.fibre += fi.fibre * portions;
    for (const [v, a] of Object.entries(fi.vitamins || {})) {
      perServing.vitamins[v] = (perServing.vitamins[v] || 0) + a * portions;
    }
    for (const [m, a] of Object.entries(fi.minerals || {})) {
      perServing.minerals[m] = (perServing.minerals[m] || 0) + a * portions;
    }
  }

  // round
  for (const k of NUTRIENT_KEYS) perServing[k] = round2(perServing[k]);
  for (const mk of ['vitamins', 'minerals']) {
    const out = {};
    for (const [k, v] of Object.entries(perServing[mk])) out[k] = round2(v);
    perServing[mk] = out;
  }

  const total = JSON.parse(JSON.stringify(perServing));
  for (const k of NUTRIENT_KEYS) total[k] = round2(perServing[k] * menu.expectedServings);
  for (const mk of ['vitamins', 'minerals']) {
    const out = {};
    for (const [k, v] of Object.entries(perServing[mk])) out[k] = round2(v * menu.expectedServings);
    total[mk] = out;
  }

  const result = { menuId: menu._id, perServing, total };

  if (guidelineId) {
    assertValidId(guidelineId, 'nutrition guideline');
    const guideline = await NutritionGuideline.findById(guidelineId).lean();
    if (!guideline) throw new ApiError(404, 'Nutrition guideline not found');
    const limits = guideline.limits || {};
    const compliance = {};
    compliance.calories = checkCompliance(perServing.calories, limits.calories, 'Calories');
    compliance.protein = checkCompliance(perServing.protein, limits.protein, 'Protein');
    compliance.carbohydrates = checkCompliance(perServing.carbohydrates, limits.carbohydrates, 'Carbohydrates');
    compliance.fats = checkCompliance(perServing.fats, limits.fats, 'Fats');
    compliance.fibre = checkCompliance(perServing.fibre, limits.fibre, 'Fibre');
    compliance.vitamins = {};
    for (const [v, a] of Object.entries(perServing.vitamins)) {
      compliance.vitamins[v] = checkCompliance(a, limits.vitamins?.[v], v);
    }
    compliance.minerals = {};
    for (const [m, a] of Object.entries(perServing.minerals)) {
      compliance.minerals[m] = checkCompliance(a, limits.minerals?.[m], m);
    }
    result.compliance = compliance;
    result.guideline = { _id: guideline._id, name: guideline.name };
  }

  if (items.length === 0) {
    // zeros already
  }

  return result;
};

// ─── Daily / Weekly ────────────────────────────────────────────────────────────
export const getDailyMenus = async (dateStr) => {
  const start = new Date(dateStr + 'T00:00:00.000Z');
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const menus = await Menu.find({ date: { $gte: start, $lt: end } })
    .populate('items.foodItem', 'name')
    .lean();
  const grouped = { Breakfast: [], Lunch: [], Snack: [] };
  for (const m of menus) {
    const entry = {
      _id: m._id,
      mealType: m.mealType,
      status: m.status,
      expectedServings: m.expectedServings,
      foodItems: (m.items ?? []).map((i) => i.foodItem?.name).filter(Boolean),
    };
    if (grouped[m.mealType]) grouped[m.mealType].push(entry);
  }
  return { date: dateStr, menus: grouped };
};

export const getWeeklyMenus = async (startStr) => {
  const start = new Date(startStr + 'T00:00:00.000Z');
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dayStart = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const dateStr = dayStart.toISOString().split('T')[0];
    const menus = await Menu.find({ date: { $gte: dayStart, $lt: dayEnd } })
      .populate('items.foodItem', 'name')
      .lean();
    const grouped = { Breakfast: [], Lunch: [], Snack: [] };
    for (const m of menus) {
      const entry = {
        _id: m._id,
        mealType: m.mealType,
        status: m.status,
        expectedServings: m.expectedServings,
        foodItems: (m.items ?? []).map((i) => i.foodItem?.name).filter(Boolean),
      };
      if (grouped[m.mealType]) grouped[m.mealType].push(entry);
    }
    days.push({ date: dateStr, menus: grouped });
  }
  return { start: startStr, days };
};

export const duplicateMenu = async (id, newDate) => {
  assertValidId(id, 'menu');

  const original = await Menu.findById(id).lean();
  if (!original) throw new ApiError(404, 'Menu not found');

  // Check if menu already exists for the new date and mealType
  const existing = await Menu.findOne({
    date: new Date(newDate),
    mealType: original.mealType,
  }).lean();
  if (existing) {
    throw new ApiError(409, `Menu for ${original.mealType} on ${newDate} already exists`);
  }

  const duplicated = await Menu.create({
    ...original,
    _id: undefined, // Let MongoDB generate new _id
    date: new Date(newDate),
    createdAt: undefined,
    updatedAt: undefined,
  });

  return duplicated.toObject ? duplicated.toObject() : duplicated;
};