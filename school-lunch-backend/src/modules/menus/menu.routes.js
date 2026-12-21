import { Router } from 'express';
import { authenticate, permit } from '../../middleware/auth.js';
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
const MENU_READ_ROLES = ['Administrator', 'Nutritionist', 'Kitchen Staff'];
const MENU_WRITE_ROLES = ['Administrator', 'Nutritionist'];

router.use(authenticate);

router.post('/', permit(...MENU_WRITE_ROLES), validate(createMenuSchema), createMenu);
router.get('/', permit(...MENU_READ_ROLES), validate(listMenuQuerySchema), listMenus);
router.get('/daily', permit(...MENU_READ_ROLES), validate(dailyMenuQuerySchema), getDailyMenus);
router.get('/weekly', permit(...MENU_READ_ROLES), validate(weeklyMenuQuerySchema), getWeeklyMenus);
router.get('/:id/nutrition', permit(...MENU_READ_ROLES), validate(menuNutritionQuerySchema), getMenuNutrition);
router.get('/:id/requirements', permit(...MENU_READ_ROLES), validate(idParamSchema), getMenuRequirements);
router.get('/:id', permit(...MENU_READ_ROLES), validate(idParamSchema), getMenu);
router.put('/:id', permit(...MENU_WRITE_ROLES), validate(updateMenuSchema), updateMenu);
router.delete('/:id', permit(...MENU_WRITE_ROLES), validate(idParamSchema), deleteMenu);
router.post('/:id/duplicate', permit(...MENU_WRITE_ROLES), validate(duplicateMenuSchema), duplicateMenu);
router.post('/:id/publish', permit(...MENU_WRITE_ROLES), validate(idParamSchema), publishMenu);
router.post('/:id/complete', permit(...MENU_WRITE_ROLES), validate(idParamSchema), completeMenu);

export default router;
