
import { z } from 'zod';
import { mcpTools } from './mcp.tools.js';
import { Recommendation } from './recommendation.model.js';
import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { applyTenantScope, toSchoolObjectId } from '../../utils/tenant.js';

const recommendationItemSchema = z.object({
  ingredientId: z.string(),
  ingredientName: z.string(),
  actionType: z.enum([
    'EXTRA_DISH',
    'INGREDIENT_REPLACEMENT',
    'PAUSE_PURCHASE',
    'USE_IN_MENU',
  ]),
  title: z.string().min(3),
  suggestedAction: z.string().min(5),
  reason: z.string().min(5),
  quantityAtRisk: z.number().min(0),
  unit: z.string(),
  daysLeft: z.number().min(0),
  estimatedSavingsINR: z.number().min(0),
});

const aiPlanSchema = z.object({
  recommendations: z.array(recommendationItemSchema),
});

export const generateWastePreventionPlan = async (days = 7, schoolId = null) => {
  const tenantSchoolId = toSchoolObjectId(schoolId);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new ApiError(500, 'GEMINI_API_KEY is missing in backend .env');
  }

  // Read-only MCP tool calls
  const [expiringData, inventoryData] = await Promise.all([
    mcpTools.get_expiring_ingredients({ days }, tenantSchoolId),
    mcpTools.get_inventory({ limit: 50 }, tenantSchoolId),
  ]);

  if (expiringData.count === 0) {
    return {
      generatedCount: 0,
      message: `No ingredients expiring within ${days} days.`,
      recommendations: [],
    };
  }

  const prompt = `You are NutriKitchen AI, a smart K-12 school lunch food waste prevention assistant in India.
Analyze the expiring ingredients and current inventory below, then return ONLY valid JSON matching this exact structure:
{
  "recommendations": [
    {
      "ingredientId": "<exact ingredientId from expiring list>",
      "ingredientName": "<exact name>",
      "actionType": "EXTRA_DISH" | "INGREDIENT_REPLACEMENT" | "PAUSE_PURCHASE" | "USE_IN_MENU",
      "title": "<short 4-7 word action title>",
      "suggestedAction": "<specific practical kitchen action for school lunch staff>",
      "reason": "<brief reason referencing quantity and days left>",
      "quantityAtRisk": <number>,
      "unit": "<g | ml | piece>",
      "daysLeft": <number>,
      "estimatedSavingsINR": <realistic Indian Rupee estimate as number>
    }
  ]
}

Expiring Ingredients (next ${days} days):
${JSON.stringify(expiringData.items, null, 2)}

Current Inventory Snapshot:
${JSON.stringify(inventoryData.items.slice(0, 20), null, 2)}

Rules:
- Generate 1 practical, high-impact recommendation for each expiring ingredient.
- Use exact ingredientId, ingredientName, unit, quantityAtRisk, and daysLeft values.
- Estimate realistic INR savings based on Indian wholesale prices.
- Output strictly JSON only, no markdown code fences.`;

  // Gemini automatic model fallback with 15-second timeout

  const modelsToTry = [
    process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
  ].filter((m, idx, arr) => arr.indexOf(m) === idx);

  let payload = null;
  let lastError = '';

  for (const model of modelsToTry) {
    console.log(`[AI] Trying Gemini model: ${model}`);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    let response;

    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
      });
    } catch (error) {
      lastError = `Network/timeout error on ${model}: ${error.message}`;
      console.error(`[AI] ${lastError}. Trying next model...`);
      continue;
    }

    if (response.ok) {
      try {
        payload = await response.json();
      } catch (error) {
        lastError = `Invalid response from ${model}: ${error.message}`;
        console.error(`[AI] ${lastError}. Trying next model...`);
        continue;
      }

      console.log(`[AI] Successfully received response from ${model}`);
      break;
    }

    lastError = `(${response.status}) on ${model}: ${await response.text()}`;

    console.error(`[AI] ${lastError}`);

    if (response.status !== 503 && response.status !== 429) {
      break;
    }
  }

  if (!payload) {
    throw new ApiError(502, `Gemini API error ${lastError}`);
  }

  // Parse AI response

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    throw new ApiError(502, 'Gemini returned an empty response');
  }

  let parsedJson;

  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new ApiError(502, 'Gemini response was not valid JSON');
  }

  // Validate AI output with Zod
  const validated = aiPlanSchema.parse(parsedJson);

  // Prevent duplicate active recommendations
  // Preserve existing Pending and Approved recommendations

  const existing = await Recommendation.find(
    applyTenantScope(
      {
        ingredientId: {
          $in: expiringData.items.map((i) => i.ingredientId),
        },
        status: {
          $in: ['Pending', 'Approved'],
        },
      },
      tenantSchoolId
    )
  )
    .select('ingredientId')
    .lean();

  const existingIds = new Set(
    existing.map((r) => String(r.ingredientId))
  );
  const validIngredientIds = new Set(
    expiringData.items.map((i) => String(i.ingredientId))
  );

  const docsToSave = validated.recommendations
    .filter(
      (rec) =>
        validIngredientIds.has(String(rec.ingredientId)) &&
        !existingIds.has(String(rec.ingredientId))
    )
    .map((rec) => ({
      ...rec,
      schoolId: tenantSchoolId,
      status: 'Pending',
    }));

  if (docsToSave.length === 0) {
    return {
      generatedCount: 0,
      windowDays: days,
      message:
        'Active recommendations already exist for all expiring ingredients.',
      recommendations: [],
    };
  }

  // Save new recommendations for Admin review
  const saved = await Recommendation.insertMany(docsToSave);

  return {
    generatedCount: saved.length,
    windowDays: days,
    recommendations: saved,
  };
};

export const listRecommendations = async ({ status } = {}, schoolId = null) => {
  const filter = applyTenantScope({}, schoolId);

  if (status && ['Pending', 'Approved', 'Dismissed'].includes(status)) {
    filter.status = status;
  }

  return Recommendation.find(filter).sort({ createdAt: -1 }).lean();
};

export const updateRecommendationStatus = async (id, status, schoolId = null) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid recommendation ID');
  }
  if (!['Approved', 'Dismissed', 'Pending'].includes(status)) {
    throw new ApiError(400, 'Status must be Pending, Approved, or Dismissed');
  }

  const updated = await Recommendation.findOneAndUpdate(
    applyTenantScope({ _id: id }, schoolId),
    { status },
    { returnDocument: 'after' }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Recommendation not found');
  }

  return updated;
};
