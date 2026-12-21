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
    permit('Administrator', 'Nutritionist'),
  validate(foodItemCreateSchema),
  nutritionController.createFoodItem
);

router.get(
  '/food-items',
    permit('Administrator', 'Nutritionist'),
  validate(foodItemListQuerySchema),
  nutritionController.listFoodItems
);

router.get(
  '/food-items/:id',
    permit('Administrator', 'Nutritionist'),
  validate(foodItemIdParamSchema),
  nutritionController.getFoodItem
);

router.put(
  '/food-items/:id',
    permit('Administrator', 'Nutritionist'),
  validate({ params: foodItemIdParamSchema.params, body: foodItemUpdateSchema.body }),
  nutritionController.updateFoodItem
);

router.delete(
  '/food-items/:id',
    permit('Administrator', 'Nutritionist'),
  validate(foodItemIdParamSchema),
  nutritionController.deleteFoodItem
);

// ─── NutritionGuideline CRUD ───────────────────────────────────────────────────

router.post(
  '/guidelines',
    permit('Administrator', 'Nutritionist'),
  validate(nutritionGuidelineCreateSchema),
  nutritionController.createNutritionGuideline
);

router.get(
  '/guidelines',
    permit('Administrator', 'Nutritionist'),
  validate(nutritionGuidelineListQuerySchema),
  nutritionController.listNutritionGuidelines
);

router.get(
  '/guidelines/:id',
    permit('Administrator', 'Nutritionist'),
  validate(nutritionGuidelineIdParamSchema),
  nutritionController.getNutritionGuideline
);

router.put(
  '/guidelines/:id',
    permit('Administrator', 'Nutritionist'),
  validate({ params: nutritionGuidelineIdParamSchema.params, body: nutritionGuidelineUpdateSchema.body }),
  nutritionController.updateNutritionGuideline
);

router.delete(
  '/guidelines/:id',
    permit('Administrator', 'Nutritionist'),
  validate(nutritionGuidelineIdParamSchema),
  nutritionController.deleteNutritionGuideline
);

// ─── Evaluation ────────────────────────────────────────────────────────────────

router.post(
  '/evaluate',
    permit('Administrator', 'Nutritionist'),
  validate(evaluateBodySchema),
  nutritionController.evaluateMeal
);

export default router;