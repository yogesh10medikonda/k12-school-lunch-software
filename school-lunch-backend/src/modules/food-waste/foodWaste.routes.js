import { Router } from 'express';
import { FoodWaste } from './foodWaste.model.js';

const router = Router();

// List waste logs with optional date filters + daily summary
router.get('/', async (req, res, next) => {
  try {
    const { dateFrom, dateTo, mealType, limit = 100 } = req.query;
    const filter = {};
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
router.post('/', async (req, res, next) => {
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

    const doc = await FoodWaste.create({
      date: new Date(date),
      mealType,
      foodName: String(foodName).trim(),
      foodItem: foodItem || null,
      preparedQty: prep,
      servedQty: serv,
      wastedQty: wast,
      unit: unit || 'g',
      reason: reason || 'Overproduction',
      estimatedCost: Number(estimatedCost) || 0,
      notes: notes ? String(notes).trim() : undefined,
    });

    res.status(201).json({ success: true, data: doc, message: 'Food waste logged' });
  } catch (err) {
    next(err);
  }
});

// Delete waste entry
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await FoodWaste.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Food waste entry not found' });
    }
    res.json({ success: true, message: 'Entry deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
