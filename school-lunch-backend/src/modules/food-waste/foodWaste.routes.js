
import { Router } from 'express';
import { authenticate, permit } from '../../middleware/auth.js';
import mongoose from 'mongoose';
import { FoodWaste } from './foodWaste.model.js';
import { FoodItem } from '../nutrition/foodItem.model.js';
import {
  resolveSchoolId,
  getWriteSchoolId,
  applyTenantScope,
  toSchoolObjectId,
} from '../../utils/tenant.js';

const router = Router();
router.use(authenticate);

// List waste logs with optional date filters + daily summary
router.get('/', permit('Administrator', 'Kitchen Staff'), async (req, res, next) => {
  try {
    const { dateFrom, dateTo, mealType, limit = 100 } = req.query;
    const filter = applyTenantScope({}, resolveSchoolId(req));

    if (mealType) filter.mealType = mealType;

    if (dateFrom || dateTo) {
      filter.date = {};
      if (dateFrom) filter.date.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
      if (dateTo) filter.date.$lte = new Date(`${dateTo}T23:59:59.999Z`);
    }

    const records = await FoodWaste.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .limit(Math.min(Number(limit) || 100, 500))
      .lean();

    res.json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
});

// Create waste entry
router.post('/', permit('Administrator', 'Kitchen Staff'), async (req, res, next) => {
  try {
    const {
      date,
      mealType,
      foodName,
      foodItem,
      preparedQty,
      servedQty,
      wastedQty,
      unit,
      reason,
      estimatedCost,
      notes,
    } = req.body;

    const prep = Number(preparedQty);
    const serv = Number(servedQty);
    const wast = Number(wastedQty);

    if (!date || !mealType || !foodName || !(prep > 0) || !(wast > 0)) {
      return res.status(400).json({
        success: false,
        message: 'Date, meal type, food name, prepared quantity, and wasted quantity are required.',
      });
    }

    if (serv + wast > prep + 0.001) {
      return res.status(400).json({
        success: false,
        message: 'Served + Wasted quantity cannot exceed Prepared quantity.',
      });
    }

    const tenantSchoolId = toSchoolObjectId(getWriteSchoolId(req));
    let safeFoodItem = null;
    if (foodItem) {
      if (!mongoose.isValidObjectId(foodItem)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid food item ID',
        });
      }
      const foodExists = await FoodItem.exists(
        applyTenantScope({ _id: foodItem }, tenantSchoolId)
      );
      if (!foodExists) {
        return res.status(404).json({
          success: false,
          message: 'Food item not found',
        });
      }
      safeFoodItem = foodItem;
    }

    const doc = await FoodWaste.create({
      schoolId: tenantSchoolId,
      date: new Date(date),
      mealType,
      foodName: String(foodName).trim(),
      foodItem: safeFoodItem,
      preparedQty: prep,
      servedQty: serv,
      wastedQty: wast,
      unit: unit || 'g',
      reason: reason || 'Overproduction',
      estimatedCost: Number(estimatedCost) || 0,
      notes: notes ? String(notes).trim() : undefined,
    });

    res.status(201).json({
      success: true,
      data: doc,
      message: 'Food waste logged',
    });
  } catch (err) {
    next(err);
  }
});

// Analytics: daily trend, top wasted foods, reason/meal breakdown, period comparison
router.get('/analytics', permit('Administrator', 'Kitchen Staff'), async (req, res, next) => {
  try {
    const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);

    const now = new Date();
    const startDate = new Date(now);
    startDate.setUTCDate(startDate.getUTCDate() - days);
    startDate.setUTCHours(0, 0, 0, 0);

    const prevStartDate = new Date(startDate);
    prevStartDate.setUTCDate(prevStartDate.getUTCDate() - days);

    const schoolId = resolveSchoolId(req);
    const [currentRows, prevRows] = await Promise.all([
      FoodWaste.find(applyTenantScope({ date: { $gte: startDate } }, schoolId))
        .sort({ date: 1 })
        .lean(),
      FoodWaste.find(
        applyTenantScope({ date: { $gte: prevStartDate, $lt: startDate } }, schoolId)
      ).lean(),
    ]);

    const summarize = (rows) => {
      let totalPrepared = 0;
      let totalServed = 0;
      let totalWasted = 0;
      let totalCost = 0;

      for (const r of rows) {
        totalPrepared += Number(r.preparedQty) || 0;
        totalServed += Number(r.servedQty) || 0;
        totalWasted += Number(r.wastedQty) || 0;
        totalCost += Number(r.estimatedCost) || 0;
      }

      const wasteRate = totalPrepared > 0
        ? (totalWasted / totalPrepared) * 100
        : 0;

      const consumptionRate = totalPrepared > 0
        ? (totalServed / totalPrepared) * 100
        : 0;

      return {
        entryCount: rows.length,
        totalPrepared: Number(totalPrepared.toFixed(2)),
        totalServed: Number(totalServed.toFixed(2)),
        totalWasted: Number(totalWasted.toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        wasteRate: Number(wasteRate.toFixed(1)),
        consumptionRate: Number(consumptionRate.toFixed(1)),
      };
    };

    const summary = summarize(currentRows);
    const previousSummary = summarize(prevRows);

    const pctChange = (curr, prev) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return Number((((curr - prev) / prev) * 100).toFixed(1));
    };

    const dailyMap = new Map();
    const foodMap = new Map();
    const reasonMap = new Map();
    const mealMap = new Map();

    for (const r of currentRows) {
      const dayKey = new Date(r.date).toISOString().split('T')[0];

      const prep = Number(r.preparedQty) || 0;
      const serv = Number(r.servedQty) || 0;
      const wast = Number(r.wastedQty) || 0;
      const cost = Number(r.estimatedCost) || 0;

      // Daily trend
      const day = dailyMap.get(dayKey) || {
        date: dayKey,
        prepared: 0,
        served: 0,
        wasted: 0,
        cost: 0,
      };

      day.prepared += prep;
      day.served += serv;
      day.wasted += wast;
      day.cost += cost;
      dailyMap.set(dayKey, day);

      // Top wasted foods
      const foodKey = String(r.foodName || 'Unknown').trim();

      const food = foodMap.get(foodKey) || {
        foodName: foodKey,
        wastedQty: 0,
        cost: 0,
        occurrences: 0,
        unit: r.unit || 'g',
      };

      food.wastedQty += wast;
      food.cost += cost;
      food.occurrences += 1;
      foodMap.set(foodKey, food);

      // By reason
      const reasonKey = r.reason || 'Other';

      const reason = reasonMap.get(reasonKey) || {
        reason: reasonKey,
        wastedQty: 0,
        cost: 0,
        count: 0,
      };

      reason.wastedQty += wast;
      reason.cost += cost;
      reason.count += 1;
      reasonMap.set(reasonKey, reason);

      // By meal type
      const mealKey = r.mealType || 'Lunch';

      const meal = mealMap.get(mealKey) || {
        mealType: mealKey,
        prepared: 0,
        served: 0,
        wasted: 0,
        cost: 0,
      };

      meal.prepared += prep;
      meal.served += serv;
      meal.wasted += wast;
      meal.cost += cost;
      mealMap.set(mealKey, meal);
    }

    const dailyTrend = Array.from(dailyMap.values())
      .map((d) => ({
        ...d,
        prepared: Number(d.prepared.toFixed(2)),
        served: Number(d.served.toFixed(2)),
        wasted: Number(d.wasted.toFixed(2)),
        cost: Number(d.cost.toFixed(2)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const topWastedFoods = Array.from(foodMap.values())
      .map((f) => ({
        ...f,
        wastedQty: Number(f.wastedQty.toFixed(2)),
        cost: Number(f.cost.toFixed(2)),
      }))
      .sort((a, b) => b.cost - a.cost || b.wastedQty - a.wastedQty)
      .slice(0, 8);

    const byReason = Array.from(reasonMap.values())
      .map((r) => ({
        ...r,
        wastedQty: Number(r.wastedQty.toFixed(2)),
        cost: Number(r.cost.toFixed(2)),
      }))
      .sort((a, b) => b.wastedQty - a.wastedQty);

    const byMealType = Array.from(mealMap.values()).map((m) => ({
      ...m,
      prepared: Number(m.prepared.toFixed(2)),
      served: Number(m.served.toFixed(2)),
      wasted: Number(m.wasted.toFixed(2)),
      cost: Number(m.cost.toFixed(2)),
    }));

    res.json({
      success: true,
      data: {
        days,
        summary,
        comparison: {
          wasteChangePct: pctChange(
            summary.totalWasted,
            previousSummary.totalWasted
          ),
          costChangePct: pctChange(
            summary.totalCost,
            previousSummary.totalCost
          ),
          previousSummary,
        },
        dailyTrend,
        topWastedFoods,
        byReason,
        byMealType,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Delete waste entry
router.delete('/:id', permit('Administrator'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid food waste ID',
      });
    }
    const deleted = await FoodWaste.findOneAndDelete(
      applyTenantScope({ _id: req.params.id }, resolveSchoolId(req))
    );

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Food waste entry not found',
      });
    }

    res.json({ success: true, message: 'Entry deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
