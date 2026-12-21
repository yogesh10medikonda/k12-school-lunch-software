import 'dotenv/config';
import mongoose from 'mongoose';
import Recommendation from '../src/modules/ai/recommendation.model.js';
import FoodWaste from '../src/modules/food-waste/foodWaste.model.js';
import Ingredient from '../src/modules/inventory/ingredient.model.js';
import StockMovement from '../src/modules/inventory/stockMovement.model.js';
import Menu from '../src/modules/menus/menu.model.js';
import FoodItem from '../src/modules/nutrition/foodItem.model.js';
import NutritionGuideline from '../src/modules/nutrition/nutritionGuideline.model.js';
import PurchaseOrder from '../src/modules/purchase-orders/purchaseOrder.model.js';
import Student from '../src/modules/students/student.model.js';
import Vendor from '../src/modules/vendors/vendor.model.js';
import VendorIngredient from '../src/modules/vendors/vendorIngredient.model.js';
import { User } from '../src/modules/auth/user.model.js';

const MISSING_SCHOOL_FILTER = {
  $or: [{ schoolId: { $exists: false } }, { schoolId: null }],
};

const TARGETS = [
  { name: 'Recommendation', model: Recommendation, legacyUniqueKeys: [] },
  { name: 'FoodWaste', model: FoodWaste, legacyUniqueKeys: [] },
  { name: 'Ingredient', model: Ingredient, legacyUniqueKeys: [{ name: 1 }] },
  { name: 'StockMovement', model: StockMovement, legacyUniqueKeys: [] },
  { name: 'Menu', model: Menu, legacyUniqueKeys: [] },
  { name: 'FoodItem', model: FoodItem, legacyUniqueKeys: [{ name: 1 }] },
  { name: 'NutritionGuideline', model: NutritionGuideline, legacyUniqueKeys: [{ name: 1 }] },
  { name: 'PurchaseOrder', model: PurchaseOrder, legacyUniqueKeys: [{ poNumber: 1 }] },
  { name: 'Student', model: Student, legacyUniqueKeys: [{ studentId: 1 }] },
  { name: 'Vendor', model: Vendor, legacyUniqueKeys: [{ name: 1 }] },
  {
    name: 'VendorIngredient',
    model: VendorIngredient,
    legacyUniqueKeys: [{ vendor: 1, ingredient: 1 }],
  },
];

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return null;
  return process.argv[idx + 1] || null;
}

function matchesKey(idxKey, targetKey) {
  const a = Object.keys(idxKey || {});
  const b = Object.keys(targetKey || {});
  if (a.length !== b.length) return false;
  return b.every((k) => idxKey[k] === targetKey[k]);
}

async function resolveTargetSchool(db, { schoolIdArg, slugArg }) {
  const schoolsCol = db.collection('schools');

  if (schoolIdArg) {
    if (!mongoose.isValidObjectId(schoolIdArg)) {
      throw new Error(`Invalid --school-id: ${schoolIdArg}`);
    }
    const found = await schoolsCol.findOne({ _id: new mongoose.Types.ObjectId(schoolIdArg) });
    if (!found) throw new Error(`No school found with _id: ${schoolIdArg}`);
    return found;
  }

  if (slugArg) {
    const found = await schoolsCol.findOne({ slug: slugArg.trim().toLowerCase() });
    if (!found) throw new Error(`No school found with slug: ${slugArg}`);
    return found;
  }

  const schools = await schoolsCol.find({}).limit(20).toArray();
  if (schools.length === 1) return schools[0];
  if (schools.length === 0) {
    throw new Error('No schools found in the database. Create or approve a school first.');
  }

  console.log('Available schools:');
  for (const s of schools) {
    console.log(`  - _id=${String(s._id)}  slug=${s.slug || '(none)'}  name=${s.name || '(unnamed)'}`);
  }
  throw new Error('Multiple schools found. Re-run with --school-id <id> or --slug <slug>.');
}

async function findLegacyIndexes(collection, legacyUniqueKeys) {
  if (!legacyUniqueKeys.length) return [];
  let indexes = [];
  try {
    indexes = await collection.indexes();
  } catch (err) {
    if (err?.code === 26 || /ns does not exist/i.test(err?.message || '')) {
      return [];
    }
    throw err;
  }

  return indexes.filter(
    (idx) =>
      idx.name !== '_id_' &&
      Boolean(idx.unique) &&
      legacyUniqueKeys.some((key) => matchesKey(idx.key, key))
  );
}

async function run() {
  const apply = process.argv.includes('--apply');
  const includeUsers = process.argv.includes('--include-users');
  const schoolIdArg = getArg('--school-id');
  const slugArg = getArg('--slug');

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set.');
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const targetSchool = await resolveTargetSchool(mongoose.connection.db, {
    schoolIdArg,
    slugArg,
  });

  console.log('Target school:', {
    id: String(targetSchool._id),
    slug: targetSchool.slug || null,
    name: targetSchool.name || null,
    mode: apply ? 'APPLY' : 'DRY RUN',
    includeUsers,
  });

  const nonSuperAdminFilter = {
    role: { $ne: 'Super Admin' },
    ...MISSING_SCHOOL_FILTER,
  };
  const missingUsers = await User.countDocuments(nonSuperAdminFilter);
  console.log(`\nNon-Super Admin users without schoolId: ${missingUsers}`);

  for (const t of TARGETS) {
    const missingCount = await t.model.countDocuments(MISSING_SCHOOL_FILTER);
    const legacyIndexes = await findLegacyIndexes(t.model.collection, t.legacyUniqueKeys);
    const legacyNames = legacyIndexes.map((i) => i.name);

    console.log(
      `  - ${t.name.padEnd(20)} missingSchoolId=${String(missingCount).padEnd(5)} legacyUniqueIndexes=[${legacyNames.join(', ')}]`
    );

    if (!apply) continue;

    for (const idx of legacyIndexes) {
      await t.model.collection.dropIndex(idx.name);
      console.log(`      dropped legacy index: ${idx.name}`);
    }

    if (missingCount > 0) {
      const res = await t.model.updateMany(MISSING_SCHOOL_FILTER, {
        $set: { schoolId: targetSchool._id },
      });
      console.log(`      backfilled ${res.modifiedCount} docs`);
    }

    await t.model.createIndexes();
    console.log('      ensured compound indexes');
  }

  if (apply && includeUsers && missingUsers > 0) {
    const userRes = await User.updateMany(nonSuperAdminFilter, {
      $set: { schoolId: targetSchool._id },
    });
    console.log(`\nBackfilled ${userRes.modifiedCount} non-Super Admin user(s).`);
  }

  if (!apply) {
    console.log('\nDRY RUN — nothing changed. Re-run with --apply (and optionally --include-users) to execute.');
  } else {
    console.log('\nMigration complete.');
  }
}

run()
  .catch((err) => {
    console.error('migrateSchoolId failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close().catch(() => {});
  });
