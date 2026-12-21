import { Router } from 'express';
import { authenticate, permit } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  vendorCreateSchema,
  vendorUpdateSchema,
  vendorIdParamSchema,
  vendorListQuerySchema,
} from './vendor.validation.js';
import {
  vendorIngredientCreateSchema,
  vendorIngredientIdParamSchema,
} from './vendorIngredient.validation.js';
import * as vendorController from './vendor.controller.js';

const router = Router();

// Auth stub: allows all in development; real JWT enforcement in Phase 9.
router.use(authenticate);

/* -------- Vendors -------- */

router.post(
  '/',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorCreateSchema),
  vendorController.createVendor
);

router.get(
  '/',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorListQuerySchema),
  vendorController.listVendors
);

/* -------- Vendor ingredient price catalog -------- */

router.post(
  '/ingredients',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorIngredientCreateSchema),
  vendorController.upsertVendorIngredient
);

router.get(
  '/:vendorId/ingredients',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorIngredientIdParamSchema),
  vendorController.listVendorIngredients
);

router.delete(
  '/ingredients/:ingredientId',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorIngredientIdParamSchema),
  vendorController.deleteVendorIngredient
);

/* -------- Vendor detail / update / delete -------- */

router.get(
  '/:id',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorIdParamSchema),
  vendorController.getVendor
);

router.put(
  '/:id',
    permit('Administrator', 'Inventory Manager'),
  validate({ params: vendorIdParamSchema.params, body: vendorUpdateSchema.body }),
  vendorController.updateVendor
);

router.delete(
  '/:id',
    permit('Administrator', 'Inventory Manager'),
  validate(vendorIdParamSchema),
  vendorController.deleteVendor
);

export default router;