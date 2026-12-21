import { Router } from 'express';
import { PurchaseOrder, PO_STATUSES } from './purchaseOrder.model.js';
import { authenticate, permit } from '../../middleware/auth.js';
import mongoose from 'mongoose';
import { Ingredient } from '../inventory/ingredient.model.js';
import { Vendor } from '../vendors/vendor.model.js';
import {
  resolveSchoolId,
  getWriteSchoolId,
  applyTenantScope,
  toSchoolObjectId,
} from '../../utils/tenant.js';

const router = Router();
router.use(authenticate, permit('Administrator', 'Inventory Manager'));

// List all purchase orders
router.get('/', async (req, res, next) => {
  try {
    const { status, limit = 100 } = req.query;
    const filter = applyTenantScope({}, resolveSchoolId(req));
    if (status && PO_STATUSES.includes(status)) filter.status = status;

    const orders = await PurchaseOrder.find(filter)
      .populate('vendor', 'name contactPerson phone')
      .populate('items.ingredient', 'name unit quantity minStockLevel')
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 100, 500))
      .lean();

    res.json({ success: true, data: orders });
  } catch (err) {
    next(err);
  }
});

// Create purchase order
router.post('/', async (req, res, next) => {
  try {
    const tenantSchoolId = toSchoolObjectId(getWriteSchoolId(req));
    const { vendor, expectedDelivery, status, items, notes } = req.body;

    if (!vendor || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Vendor and at least one ingredient item are required.',
      });
    }

    if (!mongoose.isValidObjectId(vendor)) {
      return res.status(400).json({ success: false, message: 'Invalid vendor ID' });
    }
    const vendorExists = await Vendor.exists(
      applyTenantScope({ _id: vendor }, tenantSchoolId)
    );
    if (!vendorExists) {
      return res.status(404).json({ success: false, message: 'Vendor not found' });
    }

    const cleanItems = items.map((it) => ({
      ingredient: it.ingredient,
      quantityOrdered: Number(it.quantityOrdered),
      unit: it.unit,
      unitPrice: Number(it.unitPrice) || 0,
    }));

    const uniqueIngredientIds = [...new Set(cleanItems.map((it) => String(it.ingredient || '')))];
    if (uniqueIngredientIds.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ success: false, message: 'Invalid ingredient ID in items' });
    }
    const foundIngredients = await Ingredient.countDocuments(
      applyTenantScope({ _id: { $in: uniqueIngredientIds } }, tenantSchoolId)
    );
    if (foundIngredients !== uniqueIngredientIds.length) {
      return res.status(404).json({
        success: false,
        message: 'One or more ingredients were not found in this school',
      });
    }

    const totalAmount = cleanItems.reduce(
      (sum, it) => sum + it.quantityOrdered * it.unitPrice,
      0
    );

    const poNumber = `PO-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const initialStatus = PO_STATUSES.includes(status) ? status : 'Pending';

    const created = await PurchaseOrder.create({
      schoolId: tenantSchoolId,
      poNumber,
      vendor,
      expectedDelivery: expectedDelivery ? new Date(expectedDelivery) : null,
      status: initialStatus,
      items: cleanItems,
      totalAmount: Math.round(totalAmount * 100) / 100,
      notes: notes ? String(notes).trim() : undefined,
    });

    // If created directly as Received, replenish inventory immediately
    if (initialStatus === 'Received') {
      for (const it of cleanItems) {
        await Ingredient.findOneAndUpdate(
          applyTenantScope({ _id: it.ingredient }, tenantSchoolId),
          { $inc: { quantity: it.quantityOrdered } }
        );
      }
      created.receivedDate = new Date();
      await created.save();
    }

    const populated = await PurchaseOrder.findOne(
      applyTenantScope({ _id: created._id }, tenantSchoolId)
    )
      .populate('vendor', 'name contactPerson phone')
      .populate('items.ingredient', 'name unit quantity minStockLevel')
      .lean();

    res.status(201).json({ success: true, data: populated, message: 'Purchase order created' });
  } catch (err) {
    next(err);
  }
});

// Update status (e.g., Pending -> Ordered -> Received)
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!PO_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const schoolId = resolveSchoolId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid purchase order ID' });
    }
    const po = await PurchaseOrder.findOne(
      applyTenantScope({ _id: req.params.id }, schoolId)
    );
    if (!po) {
      return res.status(404).json({ success: false, message: 'Purchase order not found' });
    }

    const wasAlreadyReceived = po.status === 'Received';
    po.status = status;

    // Auto-add ordered stock to inventory once when marked Received
    if (status === 'Received' && !wasAlreadyReceived) {
      const effectiveSchoolId = po.schoolId ?? toSchoolObjectId(schoolId);
      for (const it of po.items) {
        await Ingredient.findOneAndUpdate(
          applyTenantScope({ _id: it.ingredient }, effectiveSchoolId),
          { $inc: { quantity: it.quantityOrdered } }
        );
      }
      po.receivedDate = new Date();
    }

    await po.save();

    const populated = await PurchaseOrder.findOne(
      applyTenantScope({ _id: po._id }, schoolId)
    )
      .populate('vendor', 'name contactPerson phone')
      .populate('items.ingredient', 'name unit quantity minStockLevel')
      .lean();

    res.json({ success: true, data: populated, message: `Order marked ${status}` });
  } catch (err) {
    next(err);
  }
});

// Delete PO
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid purchase order ID' });
    }
    const deleted = await PurchaseOrder.findOneAndDelete(
      applyTenantScope({ _id: req.params.id }, resolveSchoolId(req))
    );
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Purchase order not found' });
    }
    res.json({ success: true, message: 'Purchase order deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
