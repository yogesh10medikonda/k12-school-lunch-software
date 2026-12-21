import { Router } from 'express';
import Student from '../students/student.model.js';
import Ingredient from '../inventory/ingredient.model.js';
import Menu from '../menus/menu.model.js';
import { FoodWaste } from '../food-waste/foodWaste.model.js';
import { authenticate, permit } from '../../middleware/auth.js';
import { PurchaseOrder } from '../purchase-orders/purchaseOrder.model.js';
import { resolveSchoolId, applyTenantScope } from '../../utils/tenant.js';

const router = Router();

function toDateKey(d) {
  return new Date(d).toISOString().slice(0, 10);
}

router.get('/summary', authenticate, permit('Administrator', 'Nutritionist', 'Inventory Manager'), async (req, res, next) => {
  try {
    const { period = 'daily', year = new Date().getFullYear(), month } = req.query;
    const yr = Number(year) || new Date().getFullYear();

    // Date range filter for time-series collections
    let startDate;
    let endDate;
    if (period === 'daily' && month) {
      const m = Number(month);
      startDate = new Date(Date.UTC(yr, m - 1, 1, 0, 0, 0));
      endDate = new Date(Date.UTC(yr, m, 0, 23, 59, 59));
    } else if (period === 'monthly') {
      startDate = new Date(Date.UTC(yr, 0, 1, 0, 0, 0));
      endDate = new Date(Date.UTC(yr, 11, 31, 23, 59, 59));
    } else {
      // Yearly / all-time range (last 5 years through next year)
      startDate = new Date(Date.UTC(yr - 4, 0, 1, 0, 0, 0));
      endDate = new Date(Date.UTC(yr + 1, 11, 31, 23, 59, 59));
    }

    const schoolId = resolveSchoolId(req);
    const [students, ingredients, menus, wasteLogs, purchaseOrders] = await Promise.all([
      Student.find(applyTenantScope({}, schoolId)).lean(),
      Ingredient.find(applyTenantScope({}, schoolId)).lean(),
      Menu.find(applyTenantScope({ date: { $gte: startDate, $lte: endDate } }, schoolId)).lean(),
      FoodWaste.find(applyTenantScope({ date: { $gte: startDate, $lte: endDate } }, schoolId)).lean(),
      PurchaseOrder.find(applyTenantScope({ orderDate: { $gte: startDate, $lte: endDate } }, schoolId)).lean(),
    ]);

    const now = new Date();
    const sevenDaysAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Overall Executive Summary
    const activeStudents = students.filter((s) => s.status !== 'Inactive').length;
    const allergyStudents = students.filter(
      (s) => Array.isArray(s.allergies) && s.allergies.length > 0
    ).length;

    const lowStockCount = ingredients.filter((i) => i.quantity <= i.minStockLevel).length;
    const expiringCount = ingredients.filter(
      (i) => i.expiryDate && new Date(i.expiryDate) <= sevenDaysAhead
    ).length;

    const totalServingsPlanned = menus.reduce((s, m) => s + (m.expectedServings || 0), 0);
    const publishedMenusCount = menus.filter(
      (m) => m.status === 'Published' || m.status === 'Completed'
    ).length;

    const totalPrepared = wasteLogs.reduce((s, w) => s + (w.preparedQty || 0), 0);
    const totalWasted = wasteLogs.reduce((s, w) => s + (w.wastedQty || 0), 0);
    const totalWasteCost = wasteLogs.reduce((s, w) => s + (w.estimatedCost || 0), 0);
    const overallWasteRate =
      totalPrepared > 0 ? Math.round((totalWasted / totalPrepared) * 1000) / 10 : 0;

    const totalPOSpend = purchaseOrders
      .filter((p) => p.status !== 'Cancelled')
      .reduce((s, p) => s + (p.totalAmount || 0), 0);
    const pendingPOCount = purchaseOrders.filter(
      (p) => p.status === 'Pending' || p.status === 'Ordered'
    ).length;

    // Group breakdown rows by Daily (YYYY-MM-DD), Monthly (YYYY-MM), or Yearly (YYYY)
    const bucketKey = (dateVal) => {
      const iso = toDateKey(dateVal);
      if (period === 'daily') return iso;
      if (period === 'monthly') return iso.slice(0, 7);
      return iso.slice(0, 4);
    };

    const buckets = new Map();
    const ensureBucket = (key) => {
      if (!buckets.has(key)) {
        buckets.set(key, {
          periodKey: key,
          menusCount: 0,
          servingsPlanned: 0,
          preparedQty: 0,
          wastedQty: 0,
          wasteCost: 0,
          poCount: 0,
          poSpend: 0,
        });
      }
      return buckets.get(key);
    };

    for (const m of menus) {
      const b = ensureBucket(bucketKey(m.date));
      b.menusCount += 1;
      b.servingsPlanned += m.expectedServings || 0;
    }

    for (const w of wasteLogs) {
      const b = ensureBucket(bucketKey(w.date));
      b.preparedQty += w.preparedQty || 0;
      b.wastedQty += w.wastedQty || 0;
      b.wasteCost += w.estimatedCost || 0;
    }

    for (const po of purchaseOrders) {
      if (po.status === 'Cancelled') continue;
      const b = ensureBucket(bucketKey(po.orderDate || po.createdAt));
      b.poCount += 1;
      b.poSpend += po.totalAmount || 0;
    }

    const breakdown = Array.from(buckets.values())
      .map((row) => ({
        ...row,
        preparedQty: Math.round(row.preparedQty * 10) / 10,
        wastedQty: Math.round(row.wastedQty * 10) / 10,
        wasteCost: Math.round(row.wasteCost * 100) / 100,
        poSpend: Math.round(row.poSpend * 100) / 100,
        wasteRate:
          row.preparedQty > 0
            ? Math.round((row.wastedQty / row.preparedQty) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.periodKey.localeCompare(a.periodKey));

    res.json({
      success: true,
      data: {
        summary: {
          totalStudents: students.length,
          activeStudents,
          allergyStudents,
          totalIngredients: ingredients.length,
          lowStockCount,
          expiringCount,
          totalMenus: menus.length,
          publishedMenusCount,
          totalServingsPlanned,
          totalWasted: Math.round(totalWasted * 10) / 10,
          totalWasteCost: Math.round(totalWasteCost * 100) / 100,
          overallWasteRate,
          totalPurchaseOrders: purchaseOrders.length,
          pendingPOCount,
          totalPOSpend: Math.round(totalPOSpend * 100) / 100,
        },
        breakdown,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
