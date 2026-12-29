import { json, requireViewer } from "../../../lib/auth.js";
import { aiConfigured, classifyWithAi } from "../../../lib/ai.js";
import { classifyTransaction } from "../../../lib/classify.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON." }, 400);
  }

  const merchant = String(body.merchant || "").slice(0, 80);
  const categories = Array.isArray(body.categories) ? body.categories.slice(0, 80) : [];
  const rules = body.rules && typeof body.rules === "object" ? body.rules : {};
  const local = classifyTransaction({
    merchant,
    raw: String(body.raw || "").slice(0, 500),
    categories,
    rules
  });

  if (local.confidence !== "low" || !aiConfigured()) {
    return json({ ...local, aiUsed: false });
  }

  try {
    const match = await classifyWithAi({
      merchant,
      amount: body.amount,
      date: body.date,
      raw: body.raw,
      categories
    });
    if (match) {
      return json({
        categoryId: match.id,
        source: "ai",
        confidence: "high",
        aiUsed: true
      });
    }
  } catch {
    // Fall back to the local result if the model call fails.
  }

  return json({ ...local, aiUsed: false });
}
