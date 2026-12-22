import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/modules/auth/user.model.js';
import { School } from '../src/modules/schools/school.model.js';
import { Student } from '../src/modules/students/student.model.js';
import { Vendor } from '../src/modules/vendors/vendor.model.js';
import { VendorIngredient } from '../src/modules/vendors/vendorIngredient.model.js';
import { Ingredient } from '../src/modules/inventory/ingredient.model.js';
import { StockMovement } from '../src/modules/inventory/stockMovement.model.js';
import { FoodItem } from '../src/modules/nutrition/foodItem.model.js';
import { NutritionGuideline } from '../src/modules/nutrition/nutritionGuideline.model.js';
import Menu from '../src/modules/menus/menu.model.js';
import { PurchaseOrder } from '../src/modules/purchase-orders/purchaseOrder.model.js';
import { FoodWaste } from '../src/modules/food-waste/foodWaste.model.js';

const args = process.argv.slice(2);
const emailArg = args.find((a) => a.startsWith('--email='))?.split('=')[1];
const schoolIdArg = args.find((a) => a.startsWith('--school-id='))?.split('=')[1];
const targetEmail = (emailArg || 'hackerking4091@gmail.com').trim().toLowerCase();

function utcDay(offsetDays = 0) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
}

function makeDob(gradeNum, idx) {
  const year = 2026 - (gradeNum + 5);
  const month = idx % 12;
  const day = (idx * 7) % 27 + 1;
  return new Date(Date.UTC(year, month, day));
}

const VENDORS = [
  { name: 'Sri Sai Agro Supplies', contactPerson: 'Ramesh Rao', email: 'sales@srisaiagro.in', phone: '+91 98480 11201', address: 'Guntur, AP', rating: 5, notes: 'Primary rice and dal supplier' },
  { name: 'FreshLeaf Farms', contactPerson: 'Kavitha Reddy', email: 'orders@freshleaffarms.in', phone: '+91 98480 11202', address: 'Vijayawada, AP', rating: 5, notes: 'Leafy greens and daily produce' },
  { name: 'Deccan Dairy Cooperative', contactPerson: 'Suresh Nair', email: 'supply@deccandairy.in', phone: '+91 98480 11203', address: 'Hyderabad, TS', rating: 4, notes: 'Morning toned milk & curd' },
  { name: 'Godavari Poultry House', contactPerson: 'Mahesh Babu', email: 'dispatch@godavaripoultry.in', phone: '+91 98480 11204', address: 'Rajahmundry, AP', rating: 4, notes: 'Fresh graded eggs' },
  { name: 'Annapurna Grain Mills', contactPerson: 'Prakash Gupta', email: 'info@annapurnamills.in', phone: '+91 98480 11205', address: 'Tenali, AP', rating: 5, notes: 'Chakki atta and ragi flour' },
  { name: 'Kaveri Pulses Trading', contactPerson: 'Lakshmi Menon', email: 'trade@kaveripulses.in', phone: '+91 98480 11206', address: 'Chennai, TN', rating: 4, notes: 'Wholesale lentils and chana' },
  { name: 'Balaji Oil & Spices', contactPerson: 'Venkat Reddy', email: 'orders@balajioils.in', phone: '+91 98480 11207', address: 'Kurnool, AP', rating: 4, notes: 'Cooking oil and whole spices' },
  { name: 'GreenValley Organics', contactPerson: 'Anjali Verma', email: 'care@greenvalleyorg.in', phone: '+91 98480 11208', address: 'Bengaluru, KA', rating: 5, notes: 'Organic vegetables and fruits' },
  { name: 'Narmada Cold Chain', contactPerson: 'Deepak Joshi', email: 'logistics@narmadacold.in', phone: '+91 98480 11209', address: 'Nagpur, MH', rating: 4, notes: 'Chilled paneer and frozen peas' },
  { name: 'Heritage Fruit Mart', contactPerson: 'Imran Shaik', email: 'mart@heritagefruits.in', phone: '+91 98480 11210', address: 'Nellore, AP', rating: 4, notes: 'Seasonal bananas and apples' },
  { name: 'Coastal Spice Co.', contactPerson: 'Arjun Shetty', email: 'bulk@coastalspice.in', phone: '+91 98480 11211', address: 'Mangaluru, KA', rating: 5, notes: 'Mustard, cumin, turmeric' },
  { name: 'Surya Millet Foods', contactPerson: 'Padma Sri', email: 'hello@suryamillets.in', phone: '+91 98480 11212', address: 'Anantapur, AP', rating: 5, notes: 'Ragi, poha, and rava' },
  { name: 'Metro Institutional Foods', contactPerson: 'Sanjay Mehta', email: 'edu@metrofoods.in', phone: '+91 98480 11213', address: 'Hyderabad, TS', rating: 4, notes: 'K-12 bulk dry goods' },
  { name: 'Krishna Basin Produce', contactPerson: 'Naresh Kumar', email: 'desk@krishnaproduce.in', phone: '+91 98480 11214', address: 'Mangalagiri, AP', rating: 4, notes: 'Onions, potatoes, carrots' },
  { name: 'Vijaya Milk Products', contactPerson: 'Sunita Devi', email: 'b2b@vijayamilk.in', phone: '+91 98480 11215', address: 'Ongole, AP', rating: 4, notes: 'Backup dairy and paneer vendor' },
  { name: 'Panchavati Fresh Mart', contactPerson: 'Rohan Patil', email: 'sales@panchavatifresh.in', phone: '+91 98480 11216', address: 'Pune, MH', rating: 3, notes: 'Secondary produce supplier' },
  { name: 'NavaBharat Wholesale', contactPerson: 'Harish Jain', email: 'billing@navabharatws.in', phone: '+91 98480 11217', address: 'Warangal, TS', rating: 4, notes: 'Staples and cooking oil' },
  { name: 'Southern Egg Distributors', contactPerson: 'Ravi Teja', email: 'eggdist@southpoultry.in', phone: '+91 98480 11218', address: 'Tirupati, AP', rating: 4, notes: 'Backup egg vendor' },
  { name: 'Swathi Provision Store', contactPerson: 'Swathi Kiran', email: 'orders@swathiprovisions.in', phone: '+91 98480 11219', address: 'Eluru, AP', rating: 3, notes: 'Emergency top-up groceries' },
  { name: 'Bharat Agri Direct', contactPerson: 'Vijay Shankar', email: 'direct@bharatagri.in', phone: '+91 98480 11220', address: 'Khammam, TS', rating: 5, notes: 'Farm-direct beans and dals' },
];

// 24 ingredients: base units strictly g | ml | piece
// 6 low stock (qty <= minStockLevel), 4 expiring <= 48h, 9 expiring <= 7d
const INGREDIENTS = [
  { name: 'Sona Masoori Rice', category: 'Grains', unit: 'g', quantity: 35000, minStockLevel: 50000, expiryInDays: 150, vendorIdx: 0, unitCost: 0.062 },
  { name: 'Whole Wheat Atta', category: 'Grains', unit: 'g', quantity: 48000, minStockLevel: 25000, expiryInDays: 90, vendorIdx: 4, unitCost: 0.048 },
  { name: 'Toor Dal', category: 'Pulses', unit: 'g', quantity: 12000, minStockLevel: 20000, expiryInDays: 120, vendorIdx: 0, unitCost: 0.145 },
  { name: 'Moong Dal', category: 'Pulses', unit: 'g', quantity: 18000, minStockLevel: 10000, expiryInDays: 110, vendorIdx: 5, unitCost: 0.13 },
  { name: 'Chana Dal', category: 'Pulses', unit: 'g', quantity: 7000, minStockLevel: 12000, expiryInDays: 105, vendorIdx: 5, unitCost: 0.098 },
  { name: 'Kabuli Chana', category: 'Pulses', unit: 'g', quantity: 16000, minStockLevel: 8000, expiryInDays: 130, vendorIdx: 19, unitCost: 0.125 },
  { name: 'Rajma (Red Kidney Beans)', category: 'Pulses', unit: 'g', quantity: 14000, minStockLevel: 8000, expiryInDays: 140, vendorIdx: 19, unitCost: 0.155 },
  { name: 'Ragi Flour', category: 'Grains', unit: 'g', quantity: 15000, minStockLevel: 8000, expiryInDays: 75, vendorIdx: 11, unitCost: 0.065 },
  { name: 'Poha (Flattened Rice)', category: 'Grains', unit: 'g', quantity: 12000, minStockLevel: 6000, expiryInDays: 85, vendorIdx: 11, unitCost: 0.058 },
  { name: 'Rava (Sooji)', category: 'Grains', unit: 'g', quantity: 14000, minStockLevel: 7000, expiryInDays: 80, vendorIdx: 4, unitCost: 0.052 },
  { name: 'Eggs (Fresh)', category: 'Protein', unit: 'piece', quantity: 360, minStockLevel: 200, expiryInDays: 0, vendorIdx: 3, unitCost: 7 },
  { name: 'Toned Milk', category: 'Dairy', unit: 'ml', quantity: 28000, minStockLevel: 15000, expiryInDays: 0, vendorIdx: 2, unitCost: 0.056 },
  { name: 'Fresh Curd (Dahi)', category: 'Dairy', unit: 'g', quantity: 14000, minStockLevel: 8000, expiryInDays: 1, vendorIdx: 2, unitCost: 0.072 },
  { name: 'Spinach (Palak)', category: 'Produce', unit: 'g', quantity: 4000, minStockLevel: 6000, expiryInDays: 1, vendorIdx: 1, unitCost: 0.045 },
  { name: 'Fresh Paneer', category: 'Dairy', unit: 'g', quantity: 5500, minStockLevel: 4000, expiryInDays: 3, vendorIdx: 8, unitCost: 0.36 },
  { name: 'Tomatoes', category: 'Produce', unit: 'g', quantity: 14000, minStockLevel: 8000, expiryInDays: 4, vendorIdx: 1, unitCost: 0.04 },
  { name: 'Bananas (Robusta)', category: 'Fruit', unit: 'piece', quantity: 220, minStockLevel: 120, expiryInDays: 3, vendorIdx: 9, unitCost: 4.5 },
  { name: 'Coriander Leaves', category: 'Produce', unit: 'g', quantity: 1800, minStockLevel: 1000, expiryInDays: 2, vendorIdx: 7, unitCost: 0.08 },
  { name: 'Green Peas', category: 'Produce', unit: 'g', quantity: 9000, minStockLevel: 5000, expiryInDays: 5, vendorIdx: 8, unitCost: 0.11 },
  { name: 'Onions', category: 'Produce', unit: 'g', quantity: 24000, minStockLevel: 12000, expiryInDays: 25, vendorIdx: 13, unitCost: 0.036 },
  { name: 'Potatoes', category: 'Produce', unit: 'g', quantity: 28000, minStockLevel: 15000, expiryInDays: 28, vendorIdx: 13, unitCost: 0.032 },
  { name: 'Carrots', category: 'Produce', unit: 'g', quantity: 10000, minStockLevel: 6000, expiryInDays: 10, vendorIdx: 7, unitCost: 0.055 },
  { name: 'Sunflower Cooking Oil', category: 'Pantry', unit: 'ml', quantity: 8000, minStockLevel: 15000, expiryInDays: 180, vendorIdx: 6, unitCost: 0.135 },
  { name: 'Mustard Seeds', category: 'Spices', unit: 'g', quantity: 600, minStockLevel: 1000, expiryInDays: 210, vendorIdx: 10, unitCost: 0.18 },
];

// 30 vendor-ingredient price catalog entries (human-readable kg/L/piece)
const VENDOR_PRICES = [
  [0, 'Sona Masoori Rice', 62, 'kg'],
  [12, 'Sona Masoori Rice', 65, 'kg'],
  [16, 'Sona Masoori Rice', 60, 'kg'],
  [4, 'Whole Wheat Atta', 48, 'kg'],
  [12, 'Whole Wheat Atta', 51, 'kg'],
  [0, 'Toor Dal', 145, 'kg'],
  [5, 'Toor Dal', 142, 'kg'],
  [19, 'Toor Dal', 148, 'kg'],
  [5, 'Moong Dal', 130, 'kg'],
  [5, 'Chana Dal', 98, 'kg'],
  [19, 'Kabuli Chana', 125, 'kg'],
  [19, 'Rajma (Red Kidney Beans)', 155, 'kg'],
  [11, 'Ragi Flour', 65, 'kg'],
  [11, 'Poha (Flattened Rice)', 58, 'kg'],
  [4, 'Rava (Sooji)', 52, 'kg'],
  [3, 'Eggs (Fresh)', 7, 'piece'],
  [17, 'Eggs (Fresh)', 6.8, 'piece'],
  [2, 'Toned Milk', 56, 'L'],
  [14, 'Toned Milk', 58, 'L'],
  [2, 'Fresh Curd (Dahi)', 72, 'kg'],
  [1, 'Spinach (Palak)', 45, 'kg'],
  [15, 'Spinach (Palak)', 48, 'kg'],
  [8, 'Fresh Paneer', 360, 'kg'],
  [14, 'Fresh Paneer', 348, 'kg'],
  [1, 'Tomatoes', 40, 'kg'],
  [9, 'Bananas (Robusta)', 4.5, 'piece'],
  [8, 'Green Peas', 110, 'kg'],
  [13, 'Onions', 36, 'kg'],
  [6, 'Sunflower Cooking Oil', 135, 'L'],
  [10, 'Mustard Seeds', 180, 'kg'],
];

// 22 food items with complete macro + micro nutrition
const FOOD_ITEMS = [
  { name: 'Idli & Sambar', servingSize: 220, servingUnit: 'g', calories: 285, protein: 9, carbohydrates: 52, fats: 4, fibre: 5, vitamins: { A: 120, C: 14 }, minerals: { Iron: 2.4, Calcium: 65 } },
  { name: 'Ragi Idli & Chutney', servingSize: 200, servingUnit: 'g', calories: 260, protein: 8, carbohydrates: 46, fats: 5, fibre: 6, vitamins: { B1: 0.2 }, minerals: { Calcium: 180, Iron: 3.1 } },
  { name: 'Milk Poha', servingSize: 240, servingUnit: 'g', calories: 310, protein: 10, carbohydrates: 54, fats: 6, fibre: 3, vitamins: { D: 1.5, B12: 0.6 }, minerals: { Calcium: 190, Iron: 2.2 } },
  { name: 'Rava Upma', servingSize: 200, servingUnit: 'g', calories: 295, protein: 7, carbohydrates: 47, fats: 8, fibre: 4, vitamins: { C: 10 }, minerals: { Iron: 1.8, Potassium: 210 } },
  { name: 'Boiled Eggs & Toast', servingSize: 160, servingUnit: 'g', calories: 270, protein: 15, carbohydrates: 26, fats: 11, fibre: 3, vitamins: { D: 2.2, B12: 1.1 }, minerals: { Iron: 2.0, Zinc: 1.4 } },
  { name: 'Vegetable Dalia', servingSize: 240, servingUnit: 'g', calories: 265, protein: 8, carbohydrates: 48, fats: 4, fibre: 7, vitamins: { A: 210, C: 16 }, minerals: { Iron: 2.6, Magnesium: 58 } },
  { name: 'Oats Porridge', servingSize: 250, servingUnit: 'ml', calories: 250, protein: 9, carbohydrates: 41, fats: 5, fibre: 5, vitamins: { D: 1.2 }, minerals: { Calcium: 175, Iron: 1.9 } },
  { name: 'Sambar Rice & Curd', servingSize: 320, servingUnit: 'g', calories: 440, protein: 14, carbohydrates: 74, fats: 9, fibre: 7, vitamins: { A: 190, C: 18 }, minerals: { Calcium: 165, Iron: 3.2 } },
  { name: 'Egg Fried Rice', servingSize: 300, servingUnit: 'g', calories: 465, protein: 16, carbohydrates: 68, fats: 13, fibre: 4, vitamins: { D: 1.8, A: 140 }, minerals: { Iron: 2.8, Potassium: 280 } },
  { name: 'Palak Paneer & Phulka', servingSize: 310, servingUnit: 'g', calories: 490, protein: 20, carbohydrates: 56, fats: 20, fibre: 8, vitamins: { A: 420, K: 180, C: 22 }, minerals: { Calcium: 280, Iron: 4.5 } },
  { name: 'Dal Tadka & Rice', servingSize: 320, servingUnit: 'g', calories: 430, protein: 15, carbohydrates: 72, fats: 8, fibre: 6, vitamins: { C: 14, B9: 95 }, minerals: { Iron: 3.4, Potassium: 340 } },
  { name: 'Rajma Chawal', servingSize: 330, servingUnit: 'g', calories: 470, protein: 17, carbohydrates: 78, fats: 8, fibre: 9, vitamins: { C: 12, B9: 110 }, minerals: { Iron: 4.1, Magnesium: 72 } },
  { name: 'Chole & Jeera Rice', servingSize: 330, servingUnit: 'g', calories: 485, protein: 16, carbohydrates: 80, fats: 10, fibre: 9, vitamins: { C: 15, B6: 0.4 }, minerals: { Iron: 3.9, Phosphorus: 190 } },
  { name: 'Vegetable Pulao & Raita', servingSize: 310, servingUnit: 'g', calories: 420, protein: 11, carbohydrates: 69, fats: 10, fibre: 6, vitamins: { A: 260, C: 20 }, minerals: { Calcium: 150, Iron: 2.5 } },
  { name: 'Curd Rice & Pickle', servingSize: 280, servingUnit: 'g', calories: 350, protein: 10, carbohydrates: 58, fats: 8, fibre: 2, vitamins: { B12: 0.7 }, minerals: { Calcium: 210, Potassium: 260 } },
  { name: 'Moong Dal Khichdi', servingSize: 300, servingUnit: 'g', calories: 390, protein: 14, carbohydrates: 66, fats: 7, fibre: 6, vitamins: { A: 160, C: 12 }, minerals: { Iron: 3.0, Zinc: 1.5 } },
  { name: 'Mixed Veg Sabzi & Roti', servingSize: 290, servingUnit: 'g', calories: 410, protein: 12, carbohydrates: 64, fats: 11, fibre: 9, vitamins: { A: 310, C: 28 }, minerals: { Iron: 3.6, Potassium: 410 } },
  { name: 'Banana & Roasted Chana', servingSize: 130, servingUnit: 'g', calories: 195, protein: 6, carbohydrates: 38, fats: 2, fibre: 5, vitamins: { B6: 0.45, C: 10 }, minerals: { Potassium: 420, Iron: 1.6 } },
  { name: 'Boiled Egg Chaat', servingSize: 120, servingUnit: 'g', calories: 165, protein: 11, carbohydrates: 9, fats: 9, fibre: 2, vitamins: { D: 1.6, C: 12 }, minerals: { Iron: 1.8, Zinc: 1.1 } },
  { name: 'Sprouted Moong Salad', servingSize: 140, servingUnit: 'g', calories: 145, protein: 9, carbohydrates: 23, fats: 1, fibre: 6, vitamins: { C: 24, B9: 85 }, minerals: { Iron: 2.3, Potassium: 290 } },
  { name: 'Ragi Malt (Warm)', servingSize: 200, servingUnit: 'ml', calories: 175, protein: 6, carbohydrates: 29, fats: 3, fibre: 4, vitamins: { D: 0.9 }, minerals: { Calcium: 220, Iron: 2.5 } },
  { name: 'Fruit Bowl (Banana Mix)', servingSize: 150, servingUnit: 'g', calories: 135, protein: 2, carbohydrates: 34, fats: 0.5, fibre: 4, vitamins: { C: 18, B6: 0.5 }, minerals: { Potassium: 480, Magnesium: 36 } },
];

// 20 unique nutrition guidelines
const GUIDELINES = [
  { name: 'PM POSHAN Primary Lunch', jurisdiction: 'India - PM POSHAN', gradeGroup: 'K-5', mealType: 'Lunch', limits: { calories: { min: 450, max: 550 }, protein: { min: 12, max: 22 }, carbohydrates: { min: 60, max: 85 }, fats: { min: 8, max: 18 }, fibre: { min: 5, max: 12 } } },
  { name: 'PM POSHAN Upper Primary Lunch', jurisdiction: 'India - PM POSHAN', gradeGroup: '6-8', mealType: 'Lunch', limits: { calories: { min: 700, max: 820 }, protein: { min: 20, max: 32 }, carbohydrates: { min: 95, max: 125 }, fats: { min: 14, max: 26 }, fibre: { min: 7, max: 16 } } },
  { name: 'PM POSHAN Secondary Lunch', jurisdiction: 'India - PM POSHAN', gradeGroup: '9-12', mealType: 'Lunch', limits: { calories: { min: 750, max: 900 }, protein: { min: 24, max: 38 }, carbohydrates: { min: 100, max: 135 }, fats: { min: 16, max: 30 }, fibre: { min: 8, max: 18 } } },
  { name: 'PM POSHAN Primary Breakfast', jurisdiction: 'India - PM POSHAN', gradeGroup: 'K-5', mealType: 'Breakfast', limits: { calories: { min: 250, max: 350 }, protein: { min: 7, max: 14 }, carbohydrates: { min: 38, max: 58 }, fats: { min: 4, max: 12 }, fibre: { min: 3, max: 8 } } },
  { name: 'CBSE Primary Breakfast', jurisdiction: 'India - CBSE Balanced', gradeGroup: 'K-5', mealType: 'Breakfast', limits: { calories: { min: 260, max: 360 }, protein: { min: 8, max: 15 }, carbohydrates: { min: 40, max: 58 }, fats: { min: 5, max: 12 }, fibre: { min: 3, max: 9 } } },
  { name: 'CBSE Middle Breakfast', jurisdiction: 'India - CBSE Balanced', gradeGroup: '6-8', mealType: 'Breakfast', limits: { calories: { min: 310, max: 420 }, protein: { min: 10, max: 18 }, carbohydrates: { min: 45, max: 68 }, fats: { min: 6, max: 14 }, fibre: { min: 4, max: 10 } } },
  { name: 'CBSE Senior Breakfast', jurisdiction: 'India - CBSE Balanced', gradeGroup: '9-12', mealType: 'Breakfast', limits: { calories: { min: 360, max: 480 }, protein: { min: 12, max: 22 }, carbohydrates: { min: 50, max: 75 }, fats: { min: 8, max: 16 }, fibre: { min: 5, max: 12 } } },
  { name: 'CBSE Primary Lunch', jurisdiction: 'India - CBSE Balanced', gradeGroup: 'K-5', mealType: 'Lunch', limits: { calories: { min: 420, max: 540 }, protein: { min: 12, max: 22 }, carbohydrates: { min: 55, max: 82 }, fats: { min: 8, max: 18 }, fibre: { min: 5, max: 12 } } },
  { name: 'CBSE Middle Lunch', jurisdiction: 'India - CBSE Balanced', gradeGroup: '6-8', mealType: 'Lunch', limits: { calories: { min: 520, max: 680 }, protein: { min: 16, max: 28 }, carbohydrates: { min: 70, max: 100 }, fats: { min: 10, max: 22 }, fibre: { min: 6, max: 14 } } },
  { name: 'CBSE Senior Lunch', jurisdiction: 'India - CBSE Balanced', gradeGroup: '9-12', mealType: 'Lunch', limits: { calories: { min: 620, max: 790 }, protein: { min: 20, max: 35 }, carbohydrates: { min: 80, max: 115 }, fats: { min: 12, max: 26 }, fibre: { min: 8, max: 16 } } },
  { name: 'CBSE Primary Snack', jurisdiction: 'India - CBSE Balanced', gradeGroup: 'K-5', mealType: 'Snack', limits: { calories: { min: 120, max: 210 }, protein: { min: 4, max: 10 }, carbohydrates: { min: 18, max: 35 }, fats: { min: 1, max: 8 }, fibre: { min: 2, max: 6 } } },
  { name: 'CBSE Middle Snack', jurisdiction: 'India - CBSE Balanced', gradeGroup: '6-8', mealType: 'Snack', limits: { calories: { min: 150, max: 250 }, protein: { min: 5, max: 12 }, carbohydrates: { min: 22, max: 40 }, fats: { min: 2, max: 10 }, fibre: { min: 3, max: 7 } } },
  { name: 'CBSE Senior Snack', jurisdiction: 'India - CBSE Balanced', gradeGroup: '9-12', mealType: 'Snack', limits: { calories: { min: 170, max: 280 }, protein: { min: 6, max: 14 }, carbohydrates: { min: 24, max: 44 }, fats: { min: 2, max: 11 }, fibre: { min: 3, max: 8 } } },
  { name: 'State MDM Primary Standard', jurisdiction: 'State Mid-Day Meal', gradeGroup: 'K-5', mealType: 'Lunch', limits: { calories: { min: 450, max: 520 }, protein: { min: 12, max: 20 }, carbohydrates: { min: 62, max: 80 }, fats: { min: 7, max: 16 }, fibre: { min: 4, max: 10 } } },
  { name: 'State MDM Upper Primary Standard', jurisdiction: 'State Mid-Day Meal', gradeGroup: '6-8', mealType: 'Lunch', limits: { calories: { min: 680, max: 780 }, protein: { min: 19, max: 30 }, carbohydrates: { min: 90, max: 120 }, fats: { min: 12, max: 24 }, fibre: { min: 6, max: 14 } } },
  { name: 'High-Iron Growth Plan (K-8)', jurisdiction: 'School Wellness Standard', gradeGroup: 'K-8', mealType: 'Lunch', limits: { calories: { min: 480, max: 660 }, protein: { min: 15, max: 28 }, carbohydrates: { min: 62, max: 95 }, fats: { min: 9, max: 20 }, fibre: { min: 6, max: 15 } } },
  { name: 'Calcium Boost Breakfast (K-12)', jurisdiction: 'School Wellness Standard', gradeGroup: 'K-12', mealType: 'Breakfast', limits: { calories: { min: 240, max: 390 }, protein: { min: 8, max: 18 }, carbohydrates: { min: 35, max: 62 }, fats: { min: 4, max: 14 }, fibre: { min: 3, max: 9 } } },
  { name: 'Low-Sugar Afternoon Snack', jurisdiction: 'School Wellness Standard', gradeGroup: 'K-12', mealType: 'Snack', limits: { calories: { min: 110, max: 220 }, protein: { min: 4, max: 12 }, carbohydrates: { min: 12, max: 34 }, fats: { min: 1, max: 9 }, fibre: { min: 3, max: 8 } } },
  { name: 'Plant-Forward Balanced Lunch', jurisdiction: 'Special Dietary Standard', gradeGroup: 'K-12', mealType: 'Lunch', limits: { calories: { min: 460, max: 650 }, protein: { min: 14, max: 26 }, carbohydrates: { min: 65, max: 98 }, fats: { min: 8, max: 19 }, fibre: { min: 7, max: 16 } } },
  { name: 'Athletic Student Fuel Plan', jurisdiction: 'Special Dietary Standard', gradeGroup: '9-12', mealType: 'Lunch', limits: { calories: { min: 720, max: 950 }, protein: { min: 25, max: 42 }, carbohydrates: { min: 95, max: 140 }, fats: { min: 15, max: 28 }, fibre: { min: 8, max: 18 } } },
];

// 30 students across Grades 1-10 (10 with allergy safeguards)
const STUDENT_DATA = [
  ['Aarav Sharma', '1', 'A', 'free', ['Peanut'], ['Nut-Free']],
  ['Ananya Reddy', '2', 'A', 'paid', ['Dairy'], ['Lactose-Free']],
  ['Kabir Verma', '3', 'A', 'reduced', ['Gluten'], ['Gluten-Free']],
  ['Diya Nair', '4', 'A', 'paid', [], ['Vegetarian']],
  ['Rohan Kulkarni', '5', 'A', 'free', [], []],
  ['Meera Iyer', '6', 'A', 'paid', ['Egg'], ['Vegetarian']],
  ['Vikram Patel', '7', 'A', 'reduced', [], []],
  ['Sana Fatima', '8', 'A', 'free', [], []],
  ['Ishaan Gupta', '9', 'A', 'paid', ['Tree Nuts'], ['Nut-Free']],
  ['Priya Menon', '10', 'A', 'paid', [], ['Vegetarian']],
  ['Aditya Rao', '1', 'B', 'free', [], []],
  ['Sneha Deshmukh', '2', 'B', 'reduced', ['Soy'], []],
  ['Karthik Naidu', '3', 'B', 'paid', [], []],
  ['Pooja Joshi', '4', 'B', 'free', ['Dairy'], ['Vegan']],
  ['Arjun Malhotra', '5', 'B', 'paid', [], []],
  ['Nisha Kapoor', '6', 'B', 'reduced', [], ['Jain']],
  ['Siddharth Das', '7', 'B', 'paid', ['Sesame'], []],
  ['Tanvi Agarwal', '8', 'B', 'free', [], ['Vegetarian']],
  ['Varun Choudhary', '9', 'B', 'paid', [], []],
  ['Riya Chatterjee', '10', 'B', 'not_eligible', ['Shellfish'], []],
  ['Devansh Mishra', '1', 'A', 'paid', [], []],
  ['Aanya Bansal', '2', 'A', 'free', ['Peanut'], ['Nut-Free']],
  ['Harshvardhan Singh', '3', 'A', 'reduced', [], []],
  ['Kritika Sinha', '4', 'A', 'paid', [], []],
  ['Manav Bhatt', '5', 'B', 'free', [], ['Vegetarian']],
  ['Lakshmi Narayanan', '6', 'B', 'paid', [], ['Jain']],
  ['Nikhil Hegde', '7', 'A', 'reduced', [], []],
  ['Shruti Pillai', '8', 'B', 'paid', ['Gluten'], ['Gluten-Free']],
  ['Yashwant Kumar', '9', 'B', 'free', [], []],
  ['Bhavna Tiwari', '10', 'A', 'paid', [], []],
];

// 21 menus: 7 days (-3 to +3) x 3 meal types
const MENU_PLAN = [
  [-3, 'Breakfast', 220, 'Completed', [[0, [[0, 60], [2, 25], [19, 15]]]]],
  [-3, 'Lunch', 310, 'Completed', [[7, [[0, 90], [2, 30], [12, 40]]]]],
  [-3, 'Snack', 180, 'Completed', [[17, [[16, 1], [4, 25]]]]],
  [-2, 'Breakfast', 215, 'Completed', [[2, [[8, 60], [11, 120]]]]],
  [-2, 'Lunch', 320, 'Completed', [[10, [[0, 95], [2, 35], [15, 25]]]]],
  [-2, 'Snack', 185, 'Completed', [[19, [[3, 35], [15, 20]]]]],
  [-1, 'Breakfast', 230, 'Completed', [[3, [[9, 65], [18, 20], [19, 15]]]]],
  [-1, 'Lunch', 315, 'Completed', [[11, [[6, 55], [0, 90], [15, 30]]]]],
  [-1, 'Snack', 175, 'Completed', [[20, [[7, 30], [11, 150]]]]],
  [0, 'Breakfast', 225, 'Published', [[4, [[10, 2], [1, 45]]]]],
  [0, 'Lunch', 330, 'Published', [[8, [[0, 95], [10, 1], [21, 20]]]]],
  [0, 'Snack', 190, 'Published', [[18, [[10, 1], [15, 20], [17, 5]]]]],
  [1, 'Breakfast', 220, 'Published', [[1, [[7, 55], [12, 35]]]]],
  [1, 'Lunch', 325, 'Published', [[9, [[14, 45], [13, 60], [1, 70]]]]],
  [1, 'Snack', 180, 'Published', [[21, [[16, 1]]]]],
  [2, 'Breakfast', 215, 'Published', [[6, [[11, 160], [16, 0.5]]]]],
  [2, 'Lunch', 320, 'Published', [[12, [[5, 55], [0, 90], [19, 20]]]]],
  [2, 'Snack', 175, 'Published', [[17, [[16, 1], [4, 20]]]]],
  [3, 'Breakfast', 210, 'Draft', [[5, [[1, 60], [21, 25], [18, 20]]]]],
  [3, 'Lunch', 310, 'Draft', [[13, [[0, 90], [18, 25], [12, 45]]]]],
  [3, 'Snack', 170, 'Draft', [[19, [[3, 35], [17, 5]]]]],
];

// 22 purchase orders: 4 Pending, 3 Ordered, 2 Draft, 11 Received, 2 Cancelled
const PO_DEFS = [
  ['PO-HK-2026-001', 0, -2, 2, null, 'Pending', [[0, 50000], [2, 20000]]],
  ['PO-HK-2026-002', 1, -1, 1, null, 'Pending', [[13, 8000], [15, 12000]]],
  ['PO-HK-2026-003', 6, 0, 3, null, 'Pending', [[22, 20000], [23, 1500]]],
  ['PO-HK-2026-004', 5, 0, 4, null, 'Pending', [[4, 15000], [3, 12000]]],
  ['PO-HK-2026-005', 2, -2, 1, null, 'Ordered', [[11, 30000], [12, 12000]]],
  ['PO-HK-2026-006', 3, -1, 1, null, 'Ordered', [[10, 300]]],
  ['PO-HK-2026-007', 8, -2, 2, null, 'Ordered', [[14, 8000], [18, 10000]]],
  ['PO-HK-2026-008', 9, 0, 3, null, 'Draft', [[16, 200]]],
  ['PO-HK-2026-009', 13, 0, 4, null, 'Draft', [[19, 25000], [20, 30000]]],
  ['PO-HK-2026-010', 0, -14, -12, -12, 'Received', [[0, 40000], [2, 15000]]],
  ['PO-HK-2026-011', 4, -13, -10, -10, 'Received', [[1, 35000], [9, 10000]]],
  ['PO-HK-2026-012', 2, -12, -11, -11, 'Received', [[11, 25000], [12, 10000]]],
  ['PO-HK-2026-013', 3, -11, -10, -10, 'Received', [[10, 240]]],
  ['PO-HK-2026-014', 1, -10, -9, -9, 'Received', [[13, 6000], [15, 10000]]],
  ['PO-HK-2026-015', 11, -9, -7, -7, 'Received', [[7, 10000], [8, 10000]]],
  ['PO-HK-2026-016', 19, -8, -6, -6, 'Received', [[5, 14000], [6, 12000]]],
  ['PO-HK-2026-017', 7, -7, -5, -5, 'Received', [[17, 2000], [21, 9000]]],
  ['PO-HK-2026-018', 13, -6, -4, -4, 'Received', [[19, 20000], [20, 22000]]],
  ['PO-HK-2026-019', 6, -5, -3, -3, 'Received', [[22, 15000]]],
  ['PO-HK-2026-020', 8, -4, -3, -3, 'Received', [[14, 5000], [18, 6000]]],
  ['PO-HK-2026-021', 15, -15, -13, null, 'Cancelled', [[15, 10000]]],
  ['PO-HK-2026-022', 18, -12, -10, null, 'Cancelled', [[23, 1000]]],
];

// 22 food waste logs (~3.6% overall waste rate, under 5% target)
const WASTE_DEFS = [
  [-10, 'Breakfast', 0, 220, 7, 'Overproduction', 245],
  [-10, 'Lunch', 7, 310, 12, 'Plate Waste', 480],
  [-9, 'Breakfast', 2, 210, 6, 'Leftover', 180], // normalized below to enum
  [-9, 'Lunch', 10, 320, 11, 'Overproduction', 440],
  [-8, 'Snack', 17, 180, 4, 'Plate Waste', 95],
  [-8, 'Lunch', 11, 315, 13, 'Overproduction', 520],
  [-7, 'Breakfast', 3, 225, 8, 'Preparation Trim', 210],
  [-7, 'Lunch', 12, 330, 10, 'Plate Waste', 420],
  [-6, 'Snack', 19, 175, 5, 'Spoilage / Expired', 165],
  [-6, 'Lunch', 9, 310, 14, 'Plate Waste', 630],
  [-5, 'Breakfast', 4, 220, 6, 'Quality Issue', 240],
  [-5, 'Lunch', 8, 320, 12, 'Overproduction', 540],
  [-4, 'Snack', 20, 185, 5, 'Other', 115],
  [-4, 'Lunch', 13, 315, 11, 'Plate Waste', 440],
  [-3, 'Breakfast', 0, 220, 7, 'Overproduction', 245],
  [-3, 'Lunch', 7, 310, 10, 'Plate Waste', 400],
  [-2, 'Breakfast', 2, 215, 6, 'Preparation Trim', 190],
  [-2, 'Lunch', 10, 320, 9, 'Overproduction', 360],
  [-1, 'Breakfast', 3, 230, 8, 'Plate Waste', 215],
  [-1, 'Lunch', 11, 315, 11, 'Overproduction', 440],
  [-1, 'Snack', 20, 175, 4, 'Other', 95],
  [0, 'Breakfast', 4, 225, 7, 'Preparation Trim', 260],
];

async function upsertOne(Model, filter, doc) {
  const existing = await Model.findOne(filter);
  if (existing) return { doc: existing, created: false };
  const created = await Model.create(doc);
  return { doc: created, created: true };
}

await connectDB();
try {
  let school = null;
  if (schoolIdArg) {
    if (!mongoose.isValidObjectId(schoolIdArg)) {
      throw new Error(`Invalid --school-id: ${schoolIdArg}`);
    }
    school = await School.findById(schoolIdArg);
    if (!school) throw new Error(`No school found with _id=${schoolIdArg}`);
  } else {
    const user = await User.findOne({ email: targetEmail }).select('name email role schoolId isActive emailVerified');
    if (!user) {
      throw new Error(`User ${targetEmail} not found in MongoDB.`);
    }
    console.log('Target user:', {
      name: user.name,
      email: user.email,
      role: user.role,
      schoolId: user.schoolId ? String(user.schoolId) : null,
      isActive: user.isActive,
      emailVerified: user.emailVerified,
    });
    if (!user.schoolId) {
      const allSchools = await School.find({}, 'name status slug').lean();
      console.log('\nUser has no schoolId attached. Available schools:');
      for (const s of allSchools) {
        console.log(`  --school-id=${s._id}   (${s.name} | ${s.status})`);
      }
      throw new Error('Re-run with --school-id=<id> to choose which school should receive the seeded data.');
    }
    school = await School.findById(user.schoolId);
    if (!school) {
      throw new Error(`School ${user.schoolId} referenced by ${targetEmail} does not exist.`);
    }
  }

  const schoolId = school._id;
  console.log(`\nSeeding into school: ${school.name} (${schoolId})\n`);

  const summary = {};
  const bump = (key, created) => {
    summary[key] = summary[key] || { created: 0, skipped: 0 };
    summary[key][created ? 'created' : 'skipped'] += 1;
  };

  // 1. Vendors (20)
  const vendorDocs = [];
  for (const v of VENDORS) {
    const res = await upsertOne(Vendor, { schoolId, name: v.name }, { schoolId, status: 'Active', ...v });
    vendorDocs.push(res.doc);
    bump('vendors', res.created);
  }

  // 2. Ingredients (24) + StockMovements (24)
  const ingDocs = [];
  const nowDay = utcDay(0);
  for (let i = 0; i < INGREDIENTS.length; i++) {
    const item = INGREDIENTS[i];
    const expiryDate = new Date(nowDay.getTime() + item.expiryInDays * 86400000);
    const receivedDate = new Date(nowDay.getTime() - 3 * 86400000);
    const batches =
      item.expiryInDays <= 10
        ? [{ batchNumber: `HK-B${String(i + 1).padStart(2, '0')}A`, quantity: item.quantity, expiryDate, receivedDate, unitCost: item.unitCost }]
        : [
            {
              batchNumber: `HK-B${String(i + 1).padStart(2, '0')}A`,
              quantity: Math.floor(item.quantity * 0.4),
              expiryDate: new Date(nowDay.getTime() + Math.max(15, item.expiryInDays - 30) * 86400000),
              receivedDate: new Date(nowDay.getTime() - 10 * 86400000),
              unitCost: item.unitCost,
            },
            {
              batchNumber: `HK-B${String(i + 1).padStart(2, '0')}B`,
              quantity: item.quantity - Math.floor(item.quantity * 0.4),
              expiryDate,
              receivedDate,
              unitCost: item.unitCost,
            },
          ];

    const res = await upsertOne(
      Ingredient,
      { schoolId, name: item.name },
      {
        schoolId,
        name: item.name,
        category: item.category,
        unit: item.unit,
        quantity: item.quantity,
        minStockLevel: item.minStockLevel,
        expiryDate,
        batches,
        vendor: vendorDocs[item.vendorIdx]._id,
        status: 'Active',
      }
    );
    ingDocs.push(res.doc);
    bump('ingredients', res.created);

    const ref = `SEED-HK-OPENING-${String(i + 1).padStart(2, '0')}`;
    const mvRes = await upsertOne(
      StockMovement,
      { schoolId, reference: ref },
      {
        schoolId,
        ingredient: res.doc._id,
        type: 'IN',
        quantity: item.quantity,
        quantityBefore: 0,
        quantityAfter: item.quantity,
        reason: 'Opening inventory stock',
        reference: ref,
      }
    );
    bump('stockMovements', mvRes.created);
  }

  // 3. Vendor-Ingredient prices (30)
  for (const [vendorIdx, ingredientName, price, unit] of VENDOR_PRICES) {
    const vendor = vendorDocs[vendorIdx]._id;
    const res = await upsertOne(
      VendorIngredient,
      { schoolId, vendor, ingredient: ingredientName },
      { schoolId, vendor, ingredient: ingredientName, price, unit }
    );
    bump('vendorPrices', res.created);
  }

  // 4. FoodItems (22)
  const foodDocs = [];
  for (const f of FOOD_ITEMS) {
    const res = await upsertOne(FoodItem, { schoolId, name: f.name }, { schoolId, ...f });
    foodDocs.push(res.doc);
    bump('foodItems', res.created);
  }

  // 5. NutritionGuidelines (20)
  for (const g of GUIDELINES) {
    const res = await upsertOne(NutritionGuideline, { schoolId, name: g.name }, { schoolId, ...g });
    bump('guidelines', res.created);
  }

  // 6. Students (30)
  for (let i = 0; i < STUDENT_DATA.length; i++) {
    const [name, grade, cls, eligibility, allergies, dietary] = STUDENT_DATA[i];
    const studentId = `STU-HK-${String(i + 1).padStart(3, '0')}`;
    const res = await upsertOne(
      Student,
      { schoolId, studentId },
      {
        schoolId,
        name,
        studentId,
        grade: `Grade ${grade}`,
        class: cls,
        dateOfBirth: makeDob(Number(grade), i),
        mealEligibility: eligibility,
        allergies,
        dietaryRestrictions: dietary,
        status: 'Active',
      }
    );
    bump('students', res.created);
  }

  // 7. Menus (21)
  for (const [offset, mealType, servings, status, itemDefs] of MENU_PLAN) {
    const date = utcDay(offset);
    const items = itemDefs.map(([foodIdx, lines]) => ({
      foodItem: foodDocs[foodIdx]._id,
      servingSize: foodDocs[foodIdx].servingSize,
      ingredients: lines.map(([ingIdx, qty]) => ({
        ingredient: ingDocs[ingIdx]._id,
        quantityPerServing: qty,
        unit: ingDocs[ingIdx].unit,
      })),
    }));
    const res = await upsertOne(
      Menu,
      { schoolId, date, mealType },
      {
        schoolId,
        date,
        mealType,
        expectedServings: servings,
        status,
        publishedAt: status === 'Published' || status === 'Completed' ? new Date(date.getTime() - 86400000) : null,
        completedAt: status === 'Completed' ? new Date(date.getTime() + 14 * 3600000) : null,
        items,
      }
    );
    bump('menus', res.created);
  }

  // 8. Purchase Orders (22)
  for (const [poNumber, vendorIdx, ordOff, expOff, recOff, status, itemDefs] of PO_DEFS) {
    const items = itemDefs.map(([ingIdx, qty]) => ({
      ingredient: ingDocs[ingIdx]._id,
      quantityOrdered: qty,
      unit: INGREDIENTS[ingIdx].unit,
      unitPrice: INGREDIENTS[ingIdx].unitCost,
    }));
    const totalAmount = Math.round(items.reduce((sum, it) => sum + it.quantityOrdered * it.unitPrice, 0) * 100) / 100;
    const res = await upsertOne(
      PurchaseOrder,
      { schoolId, poNumber },
      {
        schoolId,
        poNumber,
        vendor: vendorDocs[vendorIdx]._id,
        orderDate: utcDay(ordOff),
        expectedDelivery: expOff == null ? null : utcDay(expOff),
        receivedDate: recOff == null ? null : utcDay(recOff),
        status,
        items,
        totalAmount,
        notes: `Demo procurement order (${status})`,
      }
    );
    bump('purchaseOrders', res.created);
  }

  // 9. Food Waste Logs (22)
  const validReasons = new Set([
    'Overproduction',
    'Plate Waste',
    'Spoilage / Expired',
    'Preparation Trim',
    'Quality Issue',
    'Other',
  ]);
  for (const [dayOff, mealType, foodIdx, prepared, wasted, rawReason, cost] of WASTE_DEFS) {
    const date = utcDay(dayOff);
    const foodDoc = foodDocs[foodIdx];
    const reason = validReasons.has(rawReason) ? rawReason : 'Overproduction';
    const res = await upsertOne(
      FoodWaste,
      { schoolId, date, mealType, foodName: foodDoc.name },
      {
        schoolId,
        date,
        mealType,
        foodName: foodDoc.name,
        foodItem: foodDoc._id,
        preparedQty: prepared,
        servedQty: prepared - wasted,
        wastedQty: wasted,
        unit: 'servings',
        reason,
        estimatedCost: cost,
        notes: `Recorded post-${mealType.toLowerCase()} service`,
      }
    );
    bump('foodWaste', res.created);
  }

  console.log('=== SEED SUMMARY ===');
  console.table(summary);

  const totals = {
    students: await Student.countDocuments({ schoolId }),
    vendors: await Vendor.countDocuments({ schoolId }),
    ingredients: await Ingredient.countDocuments({ schoolId }),
    stockMovements: await StockMovement.countDocuments({ schoolId }),
    vendorPrices: await VendorIngredient.countDocuments({ schoolId }),
    foodItems: await FoodItem.countDocuments({ schoolId }),
    guidelines: await NutritionGuideline.countDocuments({ schoolId }),
    menus: await Menu.countDocuments({ schoolId }),
    purchaseOrders: await PurchaseOrder.countDocuments({ schoolId }),
    foodWaste: await FoodWaste.countDocuments({ schoolId }),
  };
  console.log('\n=== TOTAL RECORDS NOW IN THIS SCHOOL ===');
  console.table(totals);
} finally {
  await disconnectDB();
}