import { Router } from 'express';
import * as aiController from './ai.controller.js';

const router = Router();

router.post('/generate-waste-plan', aiController.generateWastePlan);
router.get('/recommendations', aiController.getRecommendations);
router.patch('/recommendations/:id', aiController.updateRecommendation);
router.post('/chat', aiController.chatWithAssistant);
router.get('/predictive-inventory', aiController.getPredictiveInventory);

export default router;
