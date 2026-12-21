import { Router } from 'express';
import { authenticate, permit } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  foodItemCreateSchema,
  foodItemUpdateSchema,
  foodItemIdParamSchema,
  foodItemListQuerySchema,
  nutritionGuidelineCreateSchema,
  nutritionGuidelineUpdateSchema,
  nutritionGuidelineIdParamSchema,
  nutritionGuidelineListQuerySchema,
  evaluateBodySchema,
} from './nutrition.validation.js';
import * as nutritionController from './nutrition.controller.js';

const router = Router();

// Auth stub: allows all in development; real JWT enforcement in Phase 9.
router.use(authenticate);

// ─── FoodItem CRUD ─────────────────────────────────────────────────────────────

router.post(
  '/food-items',
  validate(foodItemCreateSchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.createFoodItem
);

router.get(
  '/food-items',
  validate(foodItemListQuerySchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.listFoodItems
);

router.get(
  '/food-items/:id',
  validate(foodItemIdParamSchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.getFoodItem
);

router.put(
  '/food-items/:id',
  validate({ params: foodItemIdParamSchema.params, body: foodItemUpdateSchema.body }),
  permit('Administrator', 'Nutritionist'),
  nutritionController.updateFoodItem
);

router.delete(
  '/food-items/:id',
  validate(foodItemIdParamSchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.deleteFoodItem
);

// ─── NutritionGuideline CRUD ───────────────────────────────────────────────────

router.post(
  '/guidelines',
  validate(nutritionGuidelineCreateSchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.createNutritionGuideline
);

router.get(
  '/guidelines',
  validate(nutritionGuidelineListQuerySchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.listNutritionGuidelines
);

router.get(
  '/guidelines/:id',
  validate(nutritionGuidelineIdParamSchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.getNutritionGuideline
);

router.put(
  '/guidelines/:id',
  validate({ params: nutritionGuidelineIdParamSchema.params, body: nutritionGuidelineUpdateSchema.body }),
  permit('Administrator', 'Nutritionist'),
  nutritionController.updateNutritionGuideline
);

router.delete(
  '/guidelines/:id',
  validate(nutritionGuidelineIdParamSchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.deleteNutritionGuideline
);

// ─── Evaluation ────────────────────────────────────────────────────────────────

router.post(
  '/evaluate',
  validate(evaluateBodySchema),
  permit('Administrator', 'Nutritionist'),
  nutritionController.evaluateMeal
);

export default router;