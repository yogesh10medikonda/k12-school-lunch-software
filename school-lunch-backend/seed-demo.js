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

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const today = new Date();

  // 1. Students
  const students = [
    { name: 'Aarav Sharma', studentId: 'STU-1001', grade: '5', class: 'A', mealEligibility: 'free', allergies: ['Peanuts'], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Diya Reddy', studentId: 'STU-1002', grade: '5', class: 'A', mealEligibility: 'paid', allergies: [], dietaryRestrictions: [], status: 'Active' },
    { name: 'Rohan Verma', studentId: 'STU-1003', grade: '7', class: 'B', mealEligibility: 'reduced', allergies: ['Lactose'], dietaryRestrictions: ['Dairy-free'], status: 'Active' },
    { name: 'Ananya Nair', studentId: 'STU-1004', grade: '8', class: 'C', mealEligibility: 'paid', allergies: ['Tree nuts'], dietaryRestrictions: ['Vegetarian'], status: 'Active' },
    { name: 'Kabir Patel', studentId: 'STU-1005', grade: '6', class: 'B', mealEligibility: 'free', allergies: [], dietaryRestrictions: ['Halal'], status: 'Active' },
  ];
  for (const s of students) {
    await Student.updateOne({ studentId: s.studentId }, { $set: s }, { upsert: true });
  }

  // 2. Vendors
  const vendor = await Vendor.findOneAndUpdate(
    { name: 'FreshHarvest Agro Foods' },
    {
      $set: {
        name: 'FreshHarvest Agro Foods',
        contactPerson: 'Rajesh Kumar',
        email: 'orders@freshharvest.in',
        phone: '+91 98480 11223',
        address: 'Plot 42, Agro Park, Vijayawada',
        status: 'Active',
        rating: 5,
      },
    },
    { upsert: true, new: true }
  );

  // 3. Ingredients (including 48h expiring items & low stock)
  const ingData = [
    { name: 'Fresh Paneer Cubes', category: 'Dairy', unit: 'g', quantity: 2500, minStockLevel: 1000, expiryDate: tomorrow, vendor: vendor._id, status: 'Active' },
    { name: 'Toned Milk', category: 'Dairy', unit: 'ml', quantity: 1800, minStockLevel: 5000, expiryDate: tomorrow, vendor: vendor._id, status: 'Active' },
    { name: 'Whole Wheat Atta', category: 'Grains', unit: 'g', quantity: 18000, minStockLevel: 5000, expiryDate: nextMonth, vendor: vendor._id, status: 'Active' },
    { name: 'Toor Dal', category: 'Pulses', unit: 'g', quantity: 900, minStockLevel: 3000, expiryDate: nextMonth, vendor: vendor._id, status: 'Active' },
    { name: 'Basmati Rice', category: 'Grains', unit: 'g', quantity: 25000, minStockLevel: 8000, expiryDate: nextMonth, vendor: vendor._id, status: 'Active' },
  ];
  const savedIngs = [];
  for (const item of ingData) {
    const doc = await Ingredient.findOneAndUpdate(
      { name: item.name },
      { $set: item },
      { upsert: true, new: true }
    );
    savedIngs.push(doc);
  }

  // 4. Purchase Order
  await PurchaseOrder.updateOne(
    { poNumber: 'PO-100101' },
    {
      $set: {
        poNumber: 'PO-100101',
        vendor: vendor._id,
        orderDate: today,
        status: 'Pending',
        items: [
          { ingredient: savedIngs[1]._id, quantityOrdered: 10000, unit: 'ml', unitPrice: 0.06 },
          { ingredient: savedIngs[3]._id, quantityOrdered: 5000, unit: 'g', unitPrice: 0.14 },
        ],
        totalAmount: 1300,
        notes: 'Weekly dairy and pulses replenishment',
      },
    },
    { upsert: true }
  );

  // 5. Food Waste Logs
  const existingWaste = await FoodWaste.countDocuments();
  if (existingWaste === 0) {
    await FoodWaste.create([
      {
        date: today,
        mealType: 'Lunch',
        foodName: 'Vegetable Pulao',
        preparedQty: 150,
        servedQty: 141,
        wastedQty: 9,
        unit: 'servings',
        reason: 'Overproduction',
        estimatedCost: 270,
      },
      {
        date: today,
        mealType: 'Breakfast',
        foodName: 'Idli & Sambar',
        preparedQty: 120,
        servedQty: 116,
        wastedQty: 4,
        unit: 'servings',
        reason: 'Plate Waste',
        estimatedCost: 100,
      },
    ]);
  }

  console.log('Sample school database populated successfully!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
