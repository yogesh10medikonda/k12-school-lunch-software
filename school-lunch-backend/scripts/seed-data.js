/**
 * DEV-ONLY demo data for the K12 School Lunch app (about 87 records).
 * Plain data only: no database code lives in this file.
 * All names are fictional and all nutrition values are illustrative, not official.
 */

// ---------- Students (25) ----------
// [name, studentId, grade, class, mealEligibility, dietaryRestrictions, allergies, status]
const STUDENT_ROWS = [
  ['Ava Johnson', 'STU-1001', '9', 'A', 'paid', [], ['Peanuts'], 'Active'],
  ['Liam Carter', 'STU-1002', '9', 'B', 'free', ['Vegetarian'], [], 'Active'],
  ['Maya Patel', 'STU-1003', '10', 'A', 'reduced', [], ['Shellfish', 'Tree nuts'], 'Active'],
  ['Ethan Wright', 'STU-1004', '10', 'B', 'paid', ['Gluten-free'], [], 'Active'],
  ['Sophia Kim', 'STU-1005', '11', 'A', 'not_eligible', [], ['Dairy'], 'Active'],
  ['Noah Ali', 'STU-1006', '11', 'B', 'free', ['Halal'], [], 'Inactive'],
  ['Olivia Martinez', 'STU-1007', 'K', 'A', 'paid', [], [], 'Active'],
  ['Lucas Nguyen', 'STU-1008', 'K', 'B', 'free', [], [], 'Active'],
  ['Emma Brown', 'STU-1009', '1', 'A', 'reduced', [], ['Eggs'], 'Active'],
  ['Mason Davis', 'STU-1010', '1', 'C', 'paid', [], [], 'Active'],
  ['Isabella Garcia', 'STU-1011', '2', 'A', 'free', ['Vegetarian'], [], 'Active'],
  ['Elijah Wilson', 'STU-1012', '2', 'B', 'paid', [], [], 'Active'],
  ['Mia Thompson', 'STU-1013', '3', 'A', 'reduced', ['Dairy-free'], [], 'Active'],
  ['James Anderson', 'STU-1014', '3', 'D', 'paid', [], [], 'Active'],
  ['Charlotte Lee', 'STU-1015', '4', 'B', 'free', [], ['Peanuts'], 'Active'],
  ['Benjamin Clark', 'STU-1016', '4', 'C', 'paid', [], [], 'Active'],
  ['Amelia Rodriguez', 'STU-1017', '5', 'A', 'reduced', ['Vegetarian'], [], 'Active'],
  ['Henry Lewis', 'STU-1018', '5', 'B', 'paid', ['Gluten-free'], [], 'Active'],
  ['Harper Walker', 'STU-1019', '6', 'A', 'free', [], [], 'Active'],
  ['Alexander Hall', 'STU-1020', '6', 'C', 'paid', [], ['Tree nuts'], 'Active'],
  ['Evelyn Young', 'STU-1021', '7', 'B', 'reduced', ['Halal'], [], 'Active'],
  ['Daniel King', 'STU-1022', '8', 'A', 'paid', [], [], 'Active'],
  ['Abigail Scott', 'STU-1023', '8', 'D', 'free', [], ['Shellfish'], 'Active'],
  ['Jack Green', 'STU-1024', '12', 'A', 'not_eligible', [], [], 'Inactive'],
  ['Ella Adams', 'STU-1025', '12', 'B', 'paid', ['Vegetarian'], [], 'Active'],
];

const birthYear = (grade) => (grade === 'K' ? 2021 : 2020 - Number(grade));

export const STUDENTS = STUDENT_ROWS.map((r, i) => ({
  name: r[0],
  studentId: r[1],
  grade: r[2],
  class: r[3],
  dateOfBirth: `${birthYear(r[2])}-${String((i * 5) % 12 + 1).padStart(2, '0')}-${String((i * 7) % 28 + 1).padStart(2, '0')}`,
  mealEligibility: r[4],
  dietaryRestrictions: r[5],
  allergies: r[6],
  status: r[7],
}));

// ---------- Vendors (8) ----------
export const VENDORS = [
  { name: 'Green Valley Farms', contactPerson: 'Rita Fernandes', email: 'orders@greenvalley.example.com', phone: '555-0101', address: '12 Orchard Road', status: 'Active', rating: 5, notes: 'Fresh vegetables, delivers Mon/Wed/Fri' },
  { name: 'Sunrise Bakery', contactPerson: 'Tom Becker', email: 'sales@sunrisebakery.example.com', phone: '555-0102', address: '48 Mill Street', status: 'Active', rating: 4, notes: 'Bread and rolls, early morning delivery' },
  { name: 'FreshCatch Dairy', contactPerson: 'Anita Rao', email: 'hello@freshcatch.example.com', phone: '555-0103', address: '7 Dairy Lane', status: 'Active', rating: 4, notes: 'Milk, yogurt, cheese and eggs' },
  { name: 'Harvest Grain Co.', contactPerson: 'Luis Ortega', email: 'info@harvestgrain.example.com', phone: '555-0104', address: '90 Granary Way', status: 'Active', rating: 5, notes: 'Rice, flour, pasta and pulses in bulk' },
  { name: 'Metro Meat & Poultry', contactPerson: 'Sam Doyle', email: 'orders@metromeat.example.com', phone: '555-0105', address: '3 Market Square', status: 'Active', rating: 3, notes: 'Chilled poultry, delivery twice a week' },
  { name: 'Orchard Fresh Fruits', contactPerson: 'Priya Menon', email: 'fruit@orchardfresh.example.com', phone: '555-0106', address: '21 Garden Park', status: 'Active', rating: 4, notes: 'Seasonal fruit' },
  { name: 'Pantry Pro Supplies', contactPerson: 'Greg Hall', email: 'support@pantrypro.example.com', phone: '555-0107', address: '5 Warehouse Drive', status: 'Active', rating: 3, notes: 'Oils, salt, spices and dry goods' },
  { name: 'Coastal Foods', contactPerson: 'Nina Park', email: 'sales@coastalfoods.example.com', phone: '555-0108', address: '16 Harbour Road', status: 'Inactive', rating: 2, notes: 'Paused supplier, slow deliveries' },
];

// ---------- Ingredients (20) ----------
// [name, category, unit, quantity, minStockLevel, expiryInDays (null = none), vendorName]
// Some rows are deliberately low, out of stock or close to expiry so the alerts have something to show.
const INGREDIENT_ROWS = [
  ['Carrot', 'Vegetables', 'g', 25000, 8000, 10, 'Green Valley Farms'],
  ['Potato', 'Vegetables', 'g', 40000, 10000, 30, 'Green Valley Farms'],
  ['Tomato', 'Vegetables', 'g', 3000, 6000, 3, 'Green Valley Farms'],
  ['Spinach', 'Vegetables', 'g', 4500, 3000, 4, 'Green Valley Farms'],
  ['Onion', 'Vegetables', 'g', 18000, 5000, 25, 'Green Valley Farms'],
  ['Apple', 'Fruits', 'g', 20000, 6000, 14, 'Orchard Fresh Fruits'],
  ['Banana', 'Fruits', 'piece', 150, 100, 5, 'Orchard Fresh Fruits'],
  ['Whole Milk', 'Dairy', 'ml', 30000, 10000, 6, 'FreshCatch Dairy'],
  ['Cheddar Cheese', 'Dairy', 'g', 5000, 2000, 21, 'FreshCatch Dairy'],
  ['Plain Yogurt', 'Dairy', 'g', 1500, 4000, 2, 'FreshCatch Dairy'],
  ['Eggs', 'Dairy', 'piece', 360, 120, 12, 'FreshCatch Dairy'],
  ['Brown Rice', 'Grains', 'g', 60000, 15000, 180, 'Harvest Grain Co.'],
  ['Whole Wheat Flour', 'Grains', 'g', 35000, 10000, 120, 'Harvest Grain Co.'],
  ['Pasta', 'Grains', 'g', 28000, 8000, 300, 'Harvest Grain Co.'],
  ['Lentils', 'Protein', 'g', 16000, 5000, 240, 'Harvest Grain Co.'],
  ['Whole Wheat Bread', 'Bakery', 'piece', 40, 60, 2, 'Sunrise Bakery'],
  ['Chicken Breast', 'Protein', 'g', 22000, 8000, 5, 'Metro Meat & Poultry'],
  ['Vegetable Oil', 'Pantry', 'ml', 12000, 4000, 200, 'Pantry Pro Supplies'],
  ['Salt', 'Pantry', 'g', 0, 1000, null, 'Pantry Pro Supplies'],
  ['Basmati Rice', 'Grains', 'g', 22000, 8000, 365, 'Harvest Grain Co.'],
];

export const INGREDIENTS = INGREDIENT_ROWS.map((r) => ({
  name: r[0],
  category: r[1],
  unit: r[2],
  quantity: r[3],
  minStockLevel: r[4],
  expiryInDays: r[5],
  vendorName: r[6],
  status: 'Active',
}));

// ---------- Vendor price lists (12) ----------
// [vendorName, ingredient name, price, unit]  (prices are illustrative, no currency)
export const VENDOR_INGREDIENTS = [
  ['Green Valley Farms', 'Carrot', 1.2, 'kg'],
  ['Green Valley Farms', 'Potato', 0.9, 'kg'],
  ['Green Valley Farms', 'Tomato', 2.1, 'kg'],
  ['Green Valley Farms', 'Spinach', 3.4, 'kg'],
  ['Orchard Fresh Fruits', 'Apple', 2.2, 'kg'],
  ['Orchard Fresh Fruits', 'Banana', 0.25, 'piece'],
  ['FreshCatch Dairy', 'Whole Milk', 0.95, 'l'],
  ['FreshCatch Dairy', 'Cheddar Cheese', 9.5, 'kg'],
  ['FreshCatch Dairy', 'Eggs', 0.28, 'piece'],
  ['Harvest Grain Co.', 'Brown Rice', 1.8, 'kg'],
  ['Harvest Grain Co.', 'Whole Wheat Flour', 1.1, 'kg'],
  ['Metro Meat & Poultry', 'Chicken Breast', 7.8, 'kg'],
].map(([vendorName, ingredient, price, unit]) => ({ vendorName, ingredient, price, unit }));

// ---------- Food items (12) ----------
// [name, servingSize, servingUnit, calories, protein, carbohydrates, fats, fibre, vitamins, minerals]
const FOOD_ROWS = [
  ['Vegetable Pulao', 200, 'g', 280, 6, 48, 7, 4, { vitaminA: 120 }, { iron: 1.6 }],
  ['Grilled Chicken Wrap', 180, 'g', 360, 24, 34, 14, 3, {}, { iron: 2.1 }],
  ['Cheese Pasta', 220, 'g', 390, 15, 52, 13, 3, {}, { calcium: 180 }],
  ['Lentil Soup', 250, 'ml', 190, 11, 28, 4, 8, {}, { iron: 3.3 }],
  ['Mashed Potato', 150, 'g', 140, 3, 24, 4, 2, { vitaminC: 9 }, {}],
  ['Garden Salad', 120, 'g', 60, 2, 9, 2, 3, { vitaminC: 22, vitaminA: 300 }, {}],
  ['Fresh Apple Slices', 100, 'g', 52, 0.3, 14, 0.2, 2.4, { vitaminC: 5 }, {}],
  ['Banana', 118, 'g', 105, 1.3, 27, 0.4, 3.1, { vitaminC: 10 }, { potassium: 422 }],
  ['Whole Wheat Bread Slice', 40, 'g', 100, 4, 18, 1.5, 2.5, {}, { iron: 1.0 }],
  ['Scrambled Eggs', 100, 'g', 150, 10, 2, 11, 0, {}, { iron: 1.2 }],
  ['Plain Yogurt Cup', 125, 'g', 75, 6, 9, 2, 0, {}, { calcium: 150 }],
  ['Whole Milk Carton', 240, 'ml', 150, 8, 12, 8, 0, {}, { calcium: 276 }],
];

export const FOOD_ITEMS = FOOD_ROWS.map((r) => ({
  name: r[0],
  servingSize: r[1],
  servingUnit: r[2],
  calories: r[3],
  protein: r[4],
  carbohydrates: r[5],
  fats: r[6],
  fibre: r[7],
  vitamins: r[8],
  minerals: r[9],
}));

// ---------- Nutrition guidelines (3, illustrative only) ----------
const limits = (cal, pro, carb, fat, fib) => ({
  calories: { min: cal[0], max: cal[1] },
  protein: { min: pro[0], max: pro[1] },
  carbohydrates: { min: carb[0], max: carb[1] },
  fats: { min: fat[0], max: fat[1] },
  fibre: { min: fib[0], max: fib[1] },
});

export const GUIDELINES = [
  { name: 'Demo K-5 Lunch Guideline', jurisdiction: 'Demo (illustrative)', gradeGroup: 'K-5', mealType: 'lunch', limits: limits([450, 650], [10, 30], [55, 90], [10, 25], [3, 12]) },
  { name: 'Demo 6-8 Lunch Guideline', jurisdiction: 'Demo (illustrative)', gradeGroup: '6-8', mealType: 'lunch', limits: limits([550, 750], [12, 35], [65, 105], [12, 28], [4, 14]) },
  { name: 'Demo 9-12 Lunch Guideline', jurisdiction: 'Demo (illustrative)', gradeGroup: '9-12', mealType: 'lunch', limits: limits([600, 850], [15, 40], [70, 115], [14, 32], [5, 15]) },
];

// ---------- Menus (7) ----------
// Each item: [food item name, [[ingredient name, quantity per serving], ...]]
// servingSize is taken from the food item; the unit of each line is the ingredient's own unit.
const day = (d) => new Date(`${d}T00:00:00.000Z`);

export const MENUS = [
  { date: day('2026-12-08'), mealType: 'Lunch', expectedServings: 420, status: 'Completed', publishedAt: new Date('2026-12-05T09:00:00.000Z'), completedAt: new Date('2026-12-08T14:00:00.000Z'),
    items: [['Vegetable Pulao', [['Brown Rice', 70], ['Carrot', 20], ['Onion', 15], ['Vegetable Oil', 5]]], ['Fresh Apple Slices', [['Apple', 100]]]] },
  { date: day('2026-12-14'), mealType: 'Breakfast', expectedServings: 380, status: 'Draft',
    items: [['Scrambled Eggs', [['Eggs', 1], ['Vegetable Oil', 3]]], ['Whole Wheat Bread Slice', [['Whole Wheat Bread', 1]]], ['Whole Milk Carton', [['Whole Milk', 240]]]] },
  { date: day('2026-12-14'), mealType: 'Lunch', expectedServings: 450, status: 'Published', publishedAt: new Date('2026-12-09T09:00:00.000Z'),
    items: [['Grilled Chicken Wrap', [['Chicken Breast', 90], ['Whole Wheat Flour', 40], ['Tomato', 25], ['Spinach', 10]]], ['Garden Salad', [['Carrot', 30], ['Spinach', 20]]], ['Fresh Apple Slices', [['Apple', 100]]]] },
  { date: day('2026-12-15'), mealType: 'Lunch', expectedServings: 440, status: 'Published', publishedAt: new Date('2026-12-09T09:30:00.000Z'),
    items: [['Cheese Pasta', [['Pasta', 90], ['Cheddar Cheese', 25], ['Tomato', 30]]], ['Garden Salad', [['Carrot', 30], ['Spinach', 20]]], ['Banana', [['Banana', 1]]]] },
  { date: day('2026-12-15'), mealType: 'Snack', expectedServings: 300, status: 'Draft',
    items: [['Plain Yogurt Cup', [['Plain Yogurt', 125]]], ['Fresh Apple Slices', [['Apple', 100]]]] },
  { date: day('2026-12-16'), mealType: 'Breakfast', expectedServings: 360, status: 'Draft',
    items: [['Whole Wheat Bread Slice', [['Whole Wheat Bread', 1]]], ['Scrambled Eggs', [['Eggs', 1]]], ['Whole Milk Carton', [['Whole Milk', 240]]]] },
  { date: day('2026-12-16'), mealType: 'Lunch', expectedServings: 430, status: 'Draft',
    items: [['Lentil Soup', [['Lentils', 60], ['Onion', 15], ['Carrot', 20], ['Vegetable Oil', 4]]], ['Mashed Potato', [['Potato', 140], ['Whole Milk', 20]]], ['Whole Wheat Bread Slice', [['Whole Wheat Bread', 1]]]] },
];

// ---------- Self-check (runs without a database) ----------
export function validateData() {
  const problems = [];
  const unique = (label, list) => {
    const seen = new Set();
    for (const v of list) {
      if (seen.has(v)) problems.push(`Duplicate ${label}: ${v}`);
      seen.add(v);
    }
  };
  unique('studentId', STUDENTS.map((s) => s.studentId));
  unique('vendor', VENDORS.map((v) => v.name));
  unique('ingredient', INGREDIENTS.map((i) => i.name));
  unique('food item', FOOD_ITEMS.map((f) => f.name));
  unique('guideline', GUIDELINES.map((g) => g.name));
  unique('menu', MENUS.map((m) => `${m.date.toISOString()}|${m.mealType}`));

  const vendorNames = new Set(VENDORS.map((v) => v.name));
  const ingByName = new Map(INGREDIENTS.map((i) => [i.name, i]));
  const foodNames = new Set(FOOD_ITEMS.map((f) => f.name));

  for (const i of INGREDIENTS) {
    if (!vendorNames.has(i.vendorName)) problems.push(`Ingredient ${i.name}: unknown vendor ${i.vendorName}`);
    if (!['g', 'ml', 'piece'].includes(i.unit)) problems.push(`Ingredient ${i.name}: bad unit ${i.unit}`);
  }
  for (const p of VENDOR_INGREDIENTS) {
    if (!vendorNames.has(p.vendorName)) problems.push(`Price list: unknown vendor ${p.vendorName}`);
    if (!ingByName.has(p.ingredient)) problems.push(`Price list: unknown ingredient ${p.ingredient}`);
  }
  for (const m of MENUS) {
    for (const [food, lines] of m.items) {
      if (!foodNames.has(food)) problems.push(`Menu ${m.mealType}: unknown food item ${food}`);
      for (const [ing] of lines) {
        if (!ingByName.has(ing)) problems.push(`Menu ${m.mealType}: unknown ingredient ${ing}`);
      }
    }
  }
  for (const s of STUDENTS) {
    if (!['free', 'reduced', 'paid', 'not_eligible'].includes(s.mealEligibility)) problems.push(`Student ${s.studentId}: bad eligibility`);
  }
  return problems;
}

export const TOTAL_RECORDS =
  STUDENTS.length + VENDORS.length + INGREDIENTS.length + VENDOR_INGREDIENTS.length +
  FOOD_ITEMS.length + GUIDELINES.length + MENUS.length;