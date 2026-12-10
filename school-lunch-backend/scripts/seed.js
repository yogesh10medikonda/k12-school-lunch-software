import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Student } from '../src/modules/students/student.model.js';
import { Vendor } from '../src/modules/vendors/vendor.model.js';
import { VendorIngredient } from '../src/modules/vendors/vendorIngredient.model.js';
import { Ingredient } from '../src/modules/inventory/ingredient.model.js';
import { FoodItem } from '../src/modules/nutrition/foodItem.model.js';
import { NutritionGuideline } from '../src/modules/nutrition/nutritionGuideline.model.js';
import Menu from '../src/modules/menus/menu.model.js';
import {
  STUDENTS, VENDORS, INGREDIENTS, VENDOR_INGREDIENTS, FOOD_ITEMS, GUIDELINES, MENUS,
  validateData, TOTAL_RECORDS,
} from './seed-data.js';

/**
 * DEV-ONLY demo seed.
 *   npm run seed         adds the demo records (safe to run again: existing records are skipped)
 *   npm run seed:clear   removes ONLY the records defined in seed-data.js
 * It never deletes whole collections.
 */

const isClear = process.argv.includes('--clear');
const force = process.argv.includes('--force');

const stats = { created: 0, skipped: 0 };

// Create the record only if none exists for the given key. Existing records are never changed.
async function ensure(Model, filter, doc) {
  const existing = await Model.findOne(filter);
  if (existing) {
    stats.skipped += 1;
    return existing;
  }
  const created = await Model.create(doc);
  stats.created += 1;
  return created;
}

async function seed() {
  const vendorByName = new Map();
  for (const v of VENDORS) {
    vendorByName.set(v.name, await ensure(Vendor, { name: v.name }, v));
  }

  const now = Date.now();
  const ingredientByName = new Map();
  for (const i of INGREDIENTS) {
    const { expiryInDays, vendorName, ...rest } = i;
    const doc = {
      ...rest,
      vendor: vendorByName.get(vendorName)._id,
      expiryDate: expiryInDays == null ? null : new Date(now + expiryInDays * 86400000),
    };
    ingredientByName.set(i.name, await ensure(Ingredient, { name: i.name }, doc));
  }

  for (const p of VENDOR_INGREDIENTS) {
    const vendor = vendorByName.get(p.vendorName)._id;
    await ensure(VendorIngredient, { vendor, ingredient: p.ingredient }, {
      vendor, ingredient: p.ingredient, price: p.price, unit: p.unit,
    });
  }

  const foodByName = new Map();
  for (const f of FOOD_ITEMS) {
    foodByName.set(f.name, await ensure(FoodItem, { name: f.name }, f));
  }

  for (const g of GUIDELINES) {
    await ensure(NutritionGuideline, { name: g.name }, g);
  }

  for (const s of STUDENTS) {
    await ensure(Student, { studentId: s.studentId }, s);
  }

  for (const m of MENUS) {
    const items = m.items.map(([foodName, lines]) => ({
      foodItem: foodByName.get(foodName)._id,
      servingSize: foodByName.get(foodName).servingSize,
      ingredients: lines.map(([ingName, qty]) => ({
        ingredient: ingredientByName.get(ingName)._id,
        quantityPerServing: qty,
        unit: ingredientByName.get(ingName).unit,
      })),
    }));
    const { items: _ignored, ...rest } = m;
    await ensure(Menu, { date: m.date, mealType: m.mealType }, { ...rest, items });
  }

  console.log(`Seed finished: ${stats.created} created, ${stats.skipped} already existed (${TOTAL_RECORDS} records defined).`);
}

async function clear() {
  const vendors = await Vendor.find({ name: { $in: VENDORS.map((v) => v.name) } }, '_id');
  const counts = {};
  counts.menus = (await Menu.deleteMany({
    $or: MENUS.map((m) => ({ date: m.date, mealType: m.mealType })),
  })).deletedCount;
  counts.vendorPrices = (await VendorIngredient.deleteMany({ vendor: { $in: vendors.map((v) => v._id) } })).deletedCount;
  counts.ingredients = (await Ingredient.deleteMany({ name: { $in: INGREDIENTS.map((i) => i.name) } })).deletedCount;
  counts.vendors = (await Vendor.deleteMany({ name: { $in: VENDORS.map((v) => v.name) } })).deletedCount;
  counts.foodItems = (await FoodItem.deleteMany({ name: { $in: FOOD_ITEMS.map((f) => f.name) } })).deletedCount;
  counts.guidelines = (await NutritionGuideline.deleteMany({ name: { $in: GUIDELINES.map((g) => g.name) } })).deletedCount;
  counts.students = (await Student.deleteMany({ studentId: { $in: STUDENTS.map((s) => s.studentId) } })).deletedCount;
  console.log('Removed demo records:', counts);
}

const run = async () => {
  if (process.env.NODE_ENV === 'production' && !force) {
    throw new Error('Refusing to run in production. Add --force only if you are sure.');
  }
  const problems = validateData();
  if (problems.length) {
    throw new Error(`Seed data problems:\n - ${problems.join('\n - ')}`);
  }

  await connectDB();
  try {
    console.log(`Database: ${mongoose.connection.name}`);
    if (isClear) await clear();
    else await seed();
  } finally {
    await disconnectDB();
  }
};

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});