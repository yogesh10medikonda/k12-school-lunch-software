import { Router } from 'express';
import { authenticate, permit, USER_ROLES } from '../../middleware/auth.js';
import * as aiController from './ai.controller.js';

const router = Router();

router.use(authenticate);

router.post(
  '/generate-waste-plan',
  permit('Administrator', 'Kitchen Staff'),
  aiController.generateWastePlan
);
router.get(
  '/recommendations',
  permit(...USER_ROLES),
  aiController.getRecommendations
);
router.patch(
  '/recommendations/:id',
  permit('Administrator', 'Inventory Manager', 'Kitchen Staff'),
  aiController.updateRecommendation
);
router.post(
  '/chat',
  permit(...USER_ROLES),
  aiController.chatWithAssistant
);
router.get(
  '/predictive-inventory',
  permit('Administrator', 'Inventory Manager', 'Kitchen Staff'),
  aiController.getPredictiveInventory
);

export default router;
