import { asyncHandler } from '../../middleware/asyncHandler.js';
import { apiResponse } from '../../utils/apiResponse.js';
import * as wastePreventionService from './wastePrevention.service.js';
import * as assistantService from './assistant.service.js';

export const generateWastePlan = asyncHandler(async (req, res) => {
  const days = req.body?.days !== undefined ? Number(req.body.days) : 7;
  const result = await wastePreventionService.generateWastePreventionPlan(days);
  return apiResponse(res, 200, {
    success: true,
    data: result,
    message: 'AI food waste prevention plan generated successfully',
  });
});

export const getRecommendations = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const data = await wastePreventionService.listRecommendations({ status });
  return apiResponse(res, 200, {
    success: true,
    data,
    message: 'AI recommendations retrieved successfully',
  });
});

export const updateRecommendation = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const updated = await wastePreventionService.updateRecommendationStatus(
    req.params.id,
    status
  );
  return apiResponse(res, 200, {
    success: true,
    data: updated,
    message: `Recommendation marked as ${status}`,
  });
});

export const chatWithAssistant = asyncHandler(async (req, res) => {
  const { message, history } = req.body || {};
  const result = await assistantService.askAssistant(message, history);
  return apiResponse(res, 200, {
    success: true,
    data: result,
    message: 'AI assistant response generated successfully',
  });
});
