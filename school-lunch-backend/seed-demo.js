import 'dotenv/config';
import mongoose from 'mongoose';
import Student from './src/modules/students/student.model.js';
import Vendor from './src/modules/vendors/vendor.model.js';
import Ingredient from './src/modules/inventory/ingredient.model.js';
import Menu from './src/modules/menus/menu.model.js';
import { FoodWaste } from './src/modules/food-waste/foodWaste.model.js';
import { PurchaseOrder } from './src/modules/purchase-orders/purchaseOrder.model.js';

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB...');

  const today = new Date();
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const inTwoDays = new Date(Date.now() + 44 * 60 * 60 * 1000);
  const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  // 1. 15 Students across Grades & Classes A-D
  const students = [
    { name: 'Aarav Sharma', studentId: 'STU-1001', grade: '5', class: 'A', mealEligibility: 'free', allergies: ['Peanuts'], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Diya Reddy', studentId: 'STU-1002', grade: '5', class: 'A', mealEligibility: 'paid', allergies: [], dietaryRestrictions: [], status: 'Active' },
    { name: 'Rohan Verma', studentId: 'STU-1003', grade: '7', class: 'B', mealEligibility: 'reduced', allergies: ['Lactose'], dietaryRestrictions: ['Dairy-free'], status: 'Active' },
    { name: 'Ananya Nair', studentId: 'STU-1004', grade: '8', class: 'C', mealEligibility: 'paid', allergies: ['Tree nuts'], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Kabir Patel', studentId: 'STU-1005', grade: '6', class: 'B', mealEligibility: 'free', allergies: [], dietaryRestrictions: ['Halal'], status: 'Active' },
    { name: 'Meera Krishnan', studentId: 'STU-1006', grade: '4', class: 'A', mealEligibility: 'paid', allergies: ['Gluten'], dietaryRestrictions: ['Gluten-free'], status: 'Active' },
    { name: 'Siddharth Rao', studentId: 'STU-1007', grade: '9', class: 'D', mealEligibility: 'reduced', allergies: [], dietaryRestrictions: [], status: 'Active' },
    { name: 'Priya Menon', studentId: 'STU-1008', grade: '3', class: 'B', mealEligibility: 'free', allergies: ['Soy'], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Vivaan Gupta', studentId: 'STU-1009', grade: '10', class: 'A', mealEligibility: 'paid', allergies: [], dietaryRestrictions: [], status: 'Active' },
    { name: 'Nandini Joshi', studentId: 'STU-1010', grade: '2', class: 'C', mealEligibility: 'free', allergies: ['Peanuts', 'Dairy'], dietaryRestrictions: ['Vegan'], status: 'Active' },
    { name: 'Arjun Malhotra', studentId: 'STU-1011', grade: '11', class: 'B', mealEligibility: 'paid', allergies: [], dietaryRestrictions: [], status: 'Active' },
    { name: 'Kavya Iyer', studentId: 'STU-1012', grade: '1', class: 'A', mealEligibility: 'reduced', allergies: [], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Aditya Deshmukh', studentId: 'STU-1013', grade: '6', class: 'C', mealEligibility: 'paid', allergies: ['Shellfish'], dietaryRestrictions: [], status: 'Active' },
    { name: 'Saanvi Kulkarni', studentId: 'STU-1014', grade: '8', class: 'A', mealEligibility: 'free', allergies: [], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Reyansh Choudhury', studentId: 'STU-1015', grade: '12', class: 'D', mealEligibility: 'paid', allergies: [], dietaryRestrictions: [], status: 'Active' },
  ];
  for (const s of students) {
    await Student.updateOne({ studentId: s.studentId }, { $set: s }, { upsert: true });
  }

  // 2. 4 Vendors
  const vendorDocs = {};
  const vendors = [
    { name: 'FreshHarvest Agro Foods', contactPerson: 'Rajesh Kumar', email: 'orders@freshharvest.in', phone: '+91 98480 11223', address: 'Agro Park, Vijayawada', status: 'Active', rating: 5 },
    { name: 'DairyPure Cooperative', contactPerson: 'Sunita Devi', email: 'supply@dairypure.in', phone: '+91 98481 44556', address: 'Milk Colony, Guntur', status: 'Active', rating: 5 },
    { name: 'GreenLeaf Organic Farms', contactPerson: 'Vikram Sethi', email: 'farm@greenleaf.in', phone: '+91 98482 77889', address: 'Amaravati Road, Kuragallu', status: 'Active', rating: 4 },
    { name: 'Deccan Grain Mills', contactPerson: 'Mahesh Babu', email: 'sales@deccangrains.in', phone: '+91 98483 99001', address: 'Industrial Estate, Mangalagiri', status: 'Active', rating: 4 },
  ];
  for (const v of vendors) {
    vendorDocs[v.name] = await Vendor.findOneAndUpdate(
      { name: v.name },
      { $set: v },
      { upsert: true, new: true }
    );
  }

  // 3. 10 Ingredients (with 48h expiring items + low stock)
  const ingList = [
    { name: 'Fresh Paneer Cubes', category: 'Dairy', unit: 'g', quantity: 2500, minStockLevel: 1000, expiryDate: tomorrow, vendor: vendorDocs['DairyPure Cooperative']._id, status: 'Active' },
    { name: 'Toned Milk', category: 'Dairy', unit: 'ml', quantity: 1800, minStockLevel: 5000, expiryDate: tomorrow, vendor: vendorDocs['DairyPure Cooperative']._id, status: 'Active' },
    { name: 'Baby Spinach & Greens', category: 'Vegetables', unit: 'g', quantity: 1400, minStockLevel: 1000, expiryDate: inTwoDays, vendor: vendorDocs['GreenLeaf Organic Farms']._id, status: 'Active' },
    { name: 'Whole Wheat Atta', category: 'Grains', unit: 'g', quantity: 22000, minStockLevel: 6000, expiryDate: nextMonth, vendor: vendorDocs['Deccan Grain Mills']._id, status: 'Active' },
    { name: 'Toor Dal', category: 'Pulses', unit: 'g', quantity: 900, minStockLevel: 3500, expiryDate: nextMonth, vendor: vendorDocs['Deccan Grain Mills']._id, status: 'Active' },
    { name: 'Basmati Rice', category: 'Grains', unit: 'g', quantity: 30000, minStockLevel: 8000, expiryDate: nextMonth, vendor: vendorDocs['Deccan Grain Mills']._id, status: 'Active' },
    { name: 'Fresh Apples (Royal Gala)', category: 'Fruits', unit: 'g', quantity: 4500, minStockLevel: 2000, expiryDate: nextMonth, vendor: vendorDocs['GreenLeaf Organic Farms']._id, status: 'Active' },
    { name: 'Ripe Tomatoes', category: 'Vegetables', unit: 'g', quantity: 1100, minStockLevel: 2500, expiryDate: nextMonth, vendor: vendorDocs['FreshHarvest Agro Foods']._id, status: 'Active' },
    { name: 'Chickpeas (Kabuli Chana)', category: 'Pulses', unit: 'g', quantity: 6000, minStockLevel: 2000, expiryDate: nextMonth, vendor: vendorDocs['FreshHarvest Agro Foods']._id, status: 'Active' },
    { name: 'Cold-Pressed Sunflower Oil', category: 'Oils', unit: 'ml', quantity: 8000, minStockLevel: 2500, expiryDate: nextMonth, vendor: vendorDocs['FreshHarvest Agro Foods']._id, status: 'Active' },
  ];
  const savedIngs = {};
  for (const item of ingList) {
    savedIngs[item.name] = await Ingredient.findOneAndUpdate(
      { name: item.name },
      { $set: item },
      { upsert: true, new: true }
    );
  }

  // 4. Planned Menus with Full Daily Nutrition
  const existingMenus = await Menu.countDocuments();
  if (existingMenus <= 1) {
    const dayOffsets = [0, 1, 2, 3, 4];
    const mealTemplates = [
      {
        mealType: 'Lunch',
        servings: 420,
        status: 'Published',
        items: [
          {
            name: 'Palak Paneer & Jeera Rice Bowl',
            category: 'Main',
            calories: 480,
            protein: 22,
            carbs: 58,
            fats: 16,
            fiber: 7,
            ingredients: [
              { ingredient: savedIngs['Fresh Paneer Cubes']._id, quantityRequired: 2000, unit: 'g' },
              { ingredient: savedIngs['Baby Spinach & Greens']._id, quantityRequired: 1200, unit: 'g' },
              { ingredient: savedIngs['Basmati Rice']._id, quantityRequired: 4000, unit: 'g' },
            ],
          },
          {
            name: 'Fresh Apple Slices',
            category: 'Fruit',
            calories: 95,
            protein: 1,
            carbs: 25,
            fats: 0,
            fiber: 4,
            ingredients: [
              { ingredient: savedIngs['Fresh Apples (Royal Gala)']._id, quantityRequired: 1500, unit: 'g' },
            ],
          },
        ],
      },
      {
        mealType: 'Lunch',
        servings: 410,
        status: 'Published',
        items: [
          {
            name: 'Chana Masala with Whole Wheat Phulka',
            category: 'Main',
            calories: 510,
            protein: 20,
            carbs: 72,
            fats: 14,
            fiber: 11,
            ingredients: [
              { ingredient: savedIngs['Chickpeas (Kabuli Chana)']._id, quantityRequired: 2500, unit: 'g' },
              { ingredient: savedIngs['Whole Wheat Atta']._id, quantityRequired: 3500, unit: 'g' },
            ],
          },
        ],
      },
    ];

    for (const offset of dayOffsets) {
      const d = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
      const tpl = mealTemplates[offset % mealTemplates.length];
      await Menu.create({
        date: d,
        mealType: tpl.mealType,
        gradeGroup: 'K-12',
        servings: tpl.servings,
        status: tpl.status,
        items: tpl.items,
      });
    }
  }

  // 5. Purchase Orders
  await PurchaseOrder.updateOne(
    { poNumber: 'PO-100101' },
    {
      $set: {
        poNumber: 'PO-100101',
        vendor: vendorDocs['DairyPure Cooperative']._id,
        orderDate: today,
        status: 'Pending',
        items: [
          { ingredient: savedIngs['Toned Milk']._id, quantityOrdered: 12000, unit: 'ml', unitPrice: 0.06 },
          { ingredient: savedIngs['Fresh Paneer Cubes']._id, quantityOrdered: 4000, unit: 'g', unitPrice: 0.35 },
        ],
        totalAmount: 2120,
        notes: 'Dairy replenishment for next week',
      },
    },
    { upsert: true }
  );

  await PurchaseOrder.updateOne(
    { poNumber: 'PO-100102' },
    {
      $set: {
        poNumber: 'PO-100102',
        vendor: vendorDocs['Deccan Grain Mills']._id,
        orderDate: today,
        status: 'Approved',
        items: [
          { ingredient: savedIngs['Toor Dal']._id, quantityOrdered: 8000, unit: 'g', unitPrice: 0.15 },
        ],
        totalAmount: 1200,
        notes: 'Pulses restock',
      },
    },
    { upsert: true }
  );

  // 6. Food Waste Logs
  const existingWaste = await FoodWaste.countDocuments();
  if (existingWaste === 0) {
    await FoodWaste.create([
      {
        date: today,
        mealType: 'Lunch',
        foodName: 'Vegetable Pulao',
        preparedQty: 420,
        servedQty: 406,
        wastedQty: 14,
        unit: 'servings',
        reason: 'Overproduction',
        estimatedCost: 420,
      },
      {
        date: today,
        mealType: 'Breakfast',
        foodName: 'Idli & Sambar',
        preparedQty: 300,
        servedQty: 292,
        wastedQty: 8,
        unit: 'servings',
        reason: 'Plate Waste',
        estimatedCost: 200,
      },
      {
        date: today,
        mealType: 'Lunch',
        foodName: 'Palak Paneer Bowl',
        preparedQty: 410,
        servedQty: 401,
        wastedQty: 9,
        unit: 'servings',
        reason: 'Serving Error',
        estimatedCost: 315,
      },
    ]);
  }

  console.log('Emerald Botanical 2.0 full school dataset populated successfully!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
