import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { School } from '../src/modules/schools/school.model.js';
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
 * TENANT-SAFE DEV demo seed.
 *   npm run seed -- --school-id=<id>         adds demo records strictly to that school
 *   npm run seed:clear -- --school-id=<id>   removes ONLY seed-data.js records from that school
 * Never runs without a valid --school-id and never deletes across tenants.
 */

const args = process.argv.slice(2);
const isClear = args.includes('--clear');
const force = args.includes('--force');
const schoolIdArg = args.find((a) => a.startsWith('--school-id='))?.split('=')[1];

const stats = { created: 0, skipped: 0 };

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

async function seed(schoolId) {
  const vendorByName = new Map();
  for (const v of VENDORS) {
    vendorByName.set(v.name, await ensure(Vendor, { schoolId, name: v.name }, { ...v, schoolId }));
  }

  const now = Date.now();
  const ingredientByName = new Map();
  for (const i of INGREDIENTS) {
    const { expiryInDays, vendorName, ...rest } = i;
    const doc = {
      ...rest,
      schoolId,
      vendor: vendorByName.get(vendorName)._id,
      expiryDate: expiryInDays == null ? null : new Date(now + expiryInDays * 86400000),
    };
    ingredientByName.set(i.name, await ensure(Ingredient, { schoolId, name: i.name }, doc));
  }

  for (const p of VENDOR_INGREDIENTS) {
    const vendor = vendorByName.get(p.vendorName)._id;
    await ensure(
      VendorIngredient,
      { schoolId, vendor, ingredient: p.ingredient },
      { schoolId, vendor, ingredient: p.ingredient, price: p.price, unit: p.unit }
    );
  }

  const foodByName = new Map();
  for (const f of FOOD_ITEMS) {
    foodByName.set(f.name, await ensure(FoodItem, { schoolId, name: f.name }, { ...f, schoolId }));
  }

  for (const g of GUIDELINES) {
    await ensure(NutritionGuideline, { schoolId, name: g.name }, { ...g, schoolId });
  }

  for (const s of STUDENTS) {
    await ensure(Student, { schoolId, studentId: s.studentId }, { ...s, schoolId });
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
    await ensure(Menu, { schoolId, date: m.date, mealType: m.mealType }, { ...rest, schoolId, items });
  }

  console.log(`Seed finished for school ${schoolId}: ${stats.created} created, ${stats.skipped} already existed (${TOTAL_RECORDS} records defined).`);
}

async function clear(schoolId) {
  const vendors = await Vendor.find({ schoolId, name: { $in: VENDORS.map((v) => v.name) } }, '_id');
  const counts = {};
  counts.menus = (await Menu.deleteMany({
    schoolId,
    $or: MENUS.map((m) => ({ date: m.date, mealType: m.mealType })),
  })).deletedCount;
  counts.vendorPrices = (await VendorIngredient.deleteMany({
    schoolId,
    vendor: { $in: vendors.map((v) => v._id) },
  })).deletedCount;
  counts.ingredients = (await Ingredient.deleteMany({
    schoolId,
    name: { $in: INGREDIENTS.map((i) => i.name) },
  })).deletedCount;
  counts.vendors = (await Vendor.deleteMany({
    schoolId,
    name: { $in: VENDORS.map((v) => v.name) },
  })).deletedCount;
  counts.foodItems = (await FoodItem.deleteMany({
    schoolId,
    name: { $in: FOOD_ITEMS.map((f) => f.name) },
  })).deletedCount;
  counts.guidelines = (await NutritionGuideline.deleteMany({
    schoolId,
    name: { $in: GUIDELINES.map((g) => g.name) },
  })).deletedCount;
  counts.students = (await Student.deleteMany({
    schoolId,
    studentId: { $in: STUDENTS.map((s) => s.studentId) },
  })).deletedCount;
  console.log(`Removed demo records ONLY for school ${schoolId}:`, counts);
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
    if (!schoolIdArg || !mongoose.isValidObjectId(schoolIdArg)) {
      const schools = await School.find({}, 'name status').lean();
      console.log('\nMissing or invalid --school-id=<id>. Available schools:');
      for (const s of schools) {
        console.log(`  --school-id=${s._id}   (${s.name} | ${s.status})`);
      }
      throw new Error('Pass --school-id=<id> (for example: npm run seed -- --school-id=<id>).');
    }

    const school = await School.findById(schoolIdArg);
    if (!school) {
      throw new Error(`No school found with _id=${schoolIdArg}`);
    }

    console.log(`Target school: ${school.name} (${school._id})`);
    if (isClear) await clear(school._id);
    else await seed(school._id);
  } finally {
    await disconnectDB();
  }
};

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});