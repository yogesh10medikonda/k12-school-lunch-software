import { Router } from 'express';
import { authenticate, permit } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  ingredientCreateSchema,
  ingredientUpdateSchema,
  ingredientIdParamSchema,
  ingredientListQuerySchema,
  stockInSchema,
  stockOutSchema,
  movementListQuerySchema,
  alertsQuerySchema,
  availabilityCheckSchema,
} from './inventory.validation.js';
import * as inventoryController from './inventory.controller.js';

const router = Router();
const INVENTORY_READ_ROLES = ['Administrator', 'Inventory Manager', 'Kitchen Staff'];
const INVENTORY_WRITE_ROLES = ['Administrator', 'Inventory Manager'];

router.use(authenticate);

// Ingredient CRUD (root aliases: /api/inventory and /api/inventory/ingredients)
router.post(
  '/',
  permit(...INVENTORY_WRITE_ROLES),
  validate(ingredientCreateSchema),
  inventoryController.createIngredient
);

router.get(
  '/',
  permit(...INVENTORY_READ_ROLES),
  validate(ingredientListQuerySchema),
  inventoryController.listIngredients
);

router.post(
  '/ingredients',
  permit(...INVENTORY_WRITE_ROLES),
  validate(ingredientCreateSchema),
  inventoryController.createIngredient
);

router.get(
  '/ingredients',
  permit(...INVENTORY_READ_ROLES),
  validate(ingredientListQuerySchema),
  inventoryController.listIngredients
);

// Alerts & expiring (FEFO / food waste prevention)
router.get(
  '/alerts',
  permit(...INVENTORY_READ_ROLES),
  validate(alertsQuerySchema),
  inventoryController.getAlerts
);

router.get(
  '/expiring',
  permit(...INVENTORY_READ_ROLES),
  inventoryController.getExpiring
);

// Availability check
router.post(
  '/availability-check',
  permit(...INVENTORY_READ_ROLES),
  validate(availabilityCheckSchema),
  inventoryController.checkAvailability
);

// Single ingredient routes
router.get(
  '/ingredients/:id',
  permit(...INVENTORY_READ_ROLES),
  validate(ingredientIdParamSchema),
  inventoryController.getIngredient
);

router.put(
  '/ingredients/:id',
  permit(...INVENTORY_WRITE_ROLES),
  validate({
    params: ingredientIdParamSchema.params,
    body: ingredientUpdateSchema.body,
  }),
  inventoryController.updateIngredient
);

router.delete(
  '/ingredients/:id',
  permit(...INVENTORY_WRITE_ROLES),
  validate(ingredientIdParamSchema),
  inventoryController.deleteIngredient
);

// Stock movements (Kitchen Staff can log stock-in/out usage)
router.post(
  '/ingredients/:id/stock-in',
  permit(...INVENTORY_READ_ROLES),
  validate({
    params: ingredientIdParamSchema.params,
    body: stockInSchema.body,
  }),
  inventoryController.stockIn
);

router.post(
  '/ingredients/:id/stock-out',
  permit(...INVENTORY_READ_ROLES),
  validate({
    params: ingredientIdParamSchema.params,
    body: stockOutSchema.body,
  }),
  inventoryController.stockOut
);

router.get(
  '/ingredients/:id/movements',
  permit(...INVENTORY_READ_ROLES),
  validate({
    params: ingredientIdParamSchema.params,
    query: movementListQuerySchema.query,
  }),
  inventoryController.listMovements
);

export default router;
