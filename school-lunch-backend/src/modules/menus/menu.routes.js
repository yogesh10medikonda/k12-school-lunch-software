import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  createMenuSchema, updateMenuSchema, idParamSchema,
  duplicateMenuSchema, listMenuQuerySchema,
  menuNutritionQuerySchema, dailyMenuQuerySchema, weeklyMenuQuerySchema,
} from './menu.validation.js';
import {
  createMenu,
  listMenus,
  getMenu,
  updateMenu,
  deleteMenu,
  duplicateMenu,
  publishMenu,
  completeMenu,
  getMenuRequirements,
  getMenuNutrition,
  getDailyMenus,
  getWeeklyMenus,
} from './menu.controller.js';

const router = Router();

router.post('/', validate(createMenuSchema), createMenu);
router.get('/', validate(listMenuQuerySchema), listMenus);
router.get('/daily', validate(dailyMenuQuerySchema), getDailyMenus);
router.get('/weekly', validate(weeklyMenuQuerySchema), getWeeklyMenus);
router.get('/:id/nutrition', validate(menuNutritionQuerySchema), getMenuNutrition);
router.get('/:id/requirements', validate(idParamSchema), getMenuRequirements);
router.get('/:id', validate(idParamSchema), getMenu);
router.put('/:id', validate(updateMenuSchema), updateMenu);
router.delete('/:id', validate(idParamSchema), deleteMenu);
router.post('/:id/duplicate', validate(duplicateMenuSchema), duplicateMenu);
router.post('/:id/publish', validate(idParamSchema), publishMenu);
router.post('/:id/complete', validate(idParamSchema), completeMenu);

export default router;