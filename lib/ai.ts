// gemini.ts
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
});

interface RawInsight {
  type?: 'warning' | 'info' | 'success' | 'tip';
  title?: string;
  message?: string;
  action?: string;
  confidence?: number;
}

export interface ExpenseRecord {
  id: string;
  amount: number;
  category: string;
  description: string;
  date: string; // ISO string
}

export interface AIInsight {
  id: string;
  type: 'warning' | 'info' | 'success' | 'tip';
  title: string;
  message: string;
  action?: string;
  confidence: number;
}

const MODEL = 'gemini-2.0-flash-001'; // fast, current model

/**
 * Generate insights about expenses using Gemini, forcing JSON output.
 */
export async function generateExpenseInsights(
  expenses: ExpenseRecord[]
): Promise<AIInsight[]> {
  try {
    const expensesSummary = expenses.map((e) => ({
      amount: e.amount,
      category: e.category,
      description: e.description,
      date: e.date,
    }));

    const prompt = `You are a financial advisor AI that analyzes spending patterns and provides actionable insights.
Analyze the following expense data and provide 3-4 actionable financial insights. 
Return a JSON array of insights with this structure:
{
  "type": "warning|info|success|tip",
  "title": "Brief title",
  "message": "Detailed insight message with specific numbers when possible",
  "action": "Actionable suggestion",
  "confidence": 0.8
}

Expense Data:
${JSON.stringify(expensesSummary, null, 2)}

Focus on:
1. Spending patterns (day of week, categories)
2. Budget alerts (high spending areas)
3. Money-saving opportunities
4. Positive reinforcement for good habits

Return only the valid JSON array.`;

    const result = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = result.text;

    if (!responseText) {
      throw new Error('Empty AI response');
    }

    // Parse JSON array of insights
    const parsed = JSON.parse(responseText) as RawInsight[];

    const formatted: AIInsight[] = parsed.map((insight, idx) => ({
      id: `ai-${Date.now()}-${idx}`,
      type: (insight.type ?? 'info') as AIInsight['type'],
      title: insight.title ?? 'AI Insight',
      message: insight.message ?? 'Analysis complete',
      action: insight.action,
      confidence: insight.confidence ?? 0.8,
    }));

    return formatted;
  } catch (err) {
    console.error('❌ Error generating AI insights:', err);
    return [
      {
        id: 'fallback-1',
        type: 'info',
        title: 'AI Analysis Unavailable',
        message:
          'Unable to generate personalized insights at this time. Please try again later.',
        action: 'Refresh insights',
        confidence: 0.5,
      },
    ];
  }
}

/**
 * Categorize a single expense description into a known category.
 */
export async function categorizeExpense(description: string): Promise<string> {
  try {
    const prompt = `You are an expense categorization AI. Categorize the following expense into one of these categories:
Food, Transportation, Entertainment, Shopping, Bills, Healthcare, Other.
Respond with only the category name.

Expense: "${description}"`;

    const result = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const raw = (result.text || '').trim();

    const validCategories = [
      'Food',
      'Transportation',
      'Entertainment',
      'Shopping',
      'Bills',
      'Healthcare',
      'Other',
    ] as const;

    // Normalize simple capitalization differences
    const normalized =
      validCategories.find((c) => c.toLowerCase() === raw.toLowerCase()) ||
      'Other';

    return normalized;
  } catch (err) {
    console.error('❌ Error categorizing expense:', err);
    return 'Other';
  }
}

/**
 * Answer a user question based on expense records.
 */
export async function generateAIAnswer(
  question: string,
  context: ExpenseRecord[]
): Promise<string> {
  try {
    const expensesSummary = context.map((e) => ({
      amount: e.amount,
      category: e.category,
      description: e.description,
      date: e.date,
    }));

    const prompt = `You are a helpful financial advisor AI. Based on the following expense data, provide a detailed and actionable answer to this question: "${question}"

Expense Data:
${JSON.stringify(expensesSummary, null, 2)}

Provide a comprehensive answer that:
1. Addresses the specific question directly
2. Uses concrete data from the expenses when possible
3. Offers actionable advice
4. Keeps the response concise but informative (2-3 sentences)

Return only the answer text.`;

    const result = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const answer = result.text; // property

    if (!answer) {
      throw new Error('Empty AI response');
    }

    return answer.trim();
  } catch (err) {
    console.error('❌ Error generating AI answer:', err);
    return "I'm unable to provide a detailed answer at the moment. Please try again later.";
  }
}
