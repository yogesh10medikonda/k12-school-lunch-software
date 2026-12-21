import { mcpTools } from './mcp.tools.js';

const MODEL_FALLBACKS = [
  process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
].filter((v, i, arr) => v && arr.indexOf(v) === i);

function selectTools(message) {
  const q = message.toLowerCase();
  const selected = [];

  if (/(expir|spoil|waste|batch|fefo|leftover|urgent)/.test(q)) {
    selected.push('get_expiring_ingredients');
  }
  if (/(stock|inventory|low|ingredient|shortage|rice|carrot|egg|apple|milk|vegetable|fruit)/.test(q)) {
    selected.push('get_inventory');
  }
  if (/(student|allerg|diet|kid|child|count|how many|peanut|dairy|gluten|veg)/.test(q)) {
    selected.push('get_student_count');
  }
  if (/(menu|meal|lunch|week|tomorrow|today|schedule|plan|dish|recipe)/.test(q)) {
    selected.push('get_upcoming_menus');
  }
  if (/(nutrition|calorie|protein|guideline|target|vitamin|macro|nutrient|iron|calcium)/.test(q)) {
    selected.push('get_nutrition_guidelines');
  }

  // If the question is broad (e.g., "give me a quick report"), pull all read-only tools
  if (selected.length === 0 || /\b(report|summary|overview|status|everything|all)\b/.test(q)) {
    return [
      'get_expiring_ingredients',
      'get_inventory',
      'get_student_count',
      'get_upcoming_menus',
      'get_nutrition_guidelines',
    ];
  }

  return [...new Set(selected)];
}

async function callGeminiWithFallback(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  let lastError;
  for (const model of MODEL_FALLBACKS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 800 },
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        lastError = new Error(`Model ${model} failed (${response.status}): ${errBody}`);
        continue;
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return { reply: text.trim(), model };
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('All Gemini models failed to respond.');
}

export async function askAssistant(message, history = [], schoolId = null) {
  const trimmed = String(message || '').trim();
  if (!trimmed) {
    const err = new Error('Message is required.');
    err.statusCode = 400;
    throw err;
  }

  const toolsUsed = selectTools(trimmed);
  const context = {};

  await Promise.all(
    toolsUsed.map(async (toolName) => {
      try {
        context[toolName] = await mcpTools[toolName]({}, schoolId);
      } catch (err) {
        context[toolName] = { error: err.message };
      }
    })
  );

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Admin' : 'Assistant'}: ${m.content}`)
        .join('\n')
    : '';

  const prompt = `You are NutriKitchen AI Assistant for a K-12 school lunch management system.
Answer the admin's question clearly, concisely, and accurately using ONLY the live database context below.
If a value is missing or zero, state it honestly—never invent numbers.
Use bullet points for lists or summaries and ₹ for currency when relevant.

Live Database Context (from read-only MCP tools):
${JSON.stringify(context, null, 2)}

${recentHistory ? `Recent Conversation:\n${recentHistory}\n` : ''}Admin Question: ${trimmed}

Assistant Reply:`;

  const { reply, model } = await callGeminiWithFallback(prompt);

  return {
    reply,
    toolsUsed,
    model,
  };
}
