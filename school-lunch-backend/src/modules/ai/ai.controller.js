import { asyncHandler } from '../../middleware/asyncHandler.js';
import { apiResponse } from '../../utils/apiResponse.js';
import * as wastePreventionService from './wastePrevention.service.js';
import * as assistantService from './assistant.service.js';
import * as predictiveInventoryService from './predictiveInventory.service.js';
import { resolveSchoolId, getWriteSchoolId } from '../../utils/tenant.js';

export const generateWastePlan = asyncHandler(async (req, res) => {
  const days = req.body?.days !== undefined ? Number(req.body.days) : 7;
  const result = await wastePreventionService.generateWastePreventionPlan(days, getWriteSchoolId(req));
  return apiResponse(res, 200, {
    success: true,
    data: result,
    message: 'AI food waste prevention plan generated successfully',
  });
});

export const getRecommendations = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const data = await wastePreventionService.listRecommendations({ status }, resolveSchoolId(req));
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
    status,
    resolveSchoolId(req)
  );
  return apiResponse(res, 200, {
    success: true,
    data: updated,
    message: `Recommendation marked as ${status}`,
  });
});

export const chatWithAssistant = asyncHandler(async (req, res) => {
  const { message, history } = req.body || {};
  const result = await assistantService.askAssistant(message, history, resolveSchoolId(req));
  return apiResponse(res, 200, {
    success: true,
    data: result,
    message: 'AI assistant response generated successfully',
  });
});

export const getPredictiveInventory = asyncHandler(async (req, res) => {
  const lookbackDays = req.query.lookbackDays !== undefined ? Number(req.query.lookbackDays) : 30;
  const targetCoverDays = req.query.targetCoverDays !== undefined ? Number(req.query.targetCoverDays) : 14;
  const data = await predictiveInventoryService.getPredictiveInventory({
    lookbackDays,
    targetCoverDays,
    schoolId: resolveSchoolId(req),
  });
  return apiResponse(res, 200, {
    success: true,
    data,
    message: 'Predictive inventory forecast retrieved successfully',
  });
});

