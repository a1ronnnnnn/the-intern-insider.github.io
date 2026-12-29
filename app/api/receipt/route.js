import { json, requireViewer } from "../../../lib/auth.js";
import { aiConfigured, readReceiptWithAi } from "../../../lib/ai.js";
import { classifyTransaction } from "../../../lib/classify.js";
import { readReceiptLocally } from "../../../lib/receipt.js";
import { todayIso } from "../../../lib/months.js";
import { roundMoney } from "../../../lib/money.js";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf"
]);

function guessMime(file) {
  if (file.type && ALLOWED.has(file.type)) return file.type;
  const name = String(file.name || "").toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return file.type || "";
}

export async function POST(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Expected a receipt upload." }, 400);
  }

  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return json({ error: "Drop an image or PDF receipt." }, 400);
  }

  const mimeType = guessMime(file);
  if (!ALLOWED.has(mimeType)) {
    return json({ error: "Receipt must be an image or PDF." }, 400);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_BYTES) {
    return json({ error: "Receipt must be between 1 byte and 8 MB." }, 400);
  }

  let categories = [];
  let rules = {};
  try {
    categories = JSON.parse(String(form.get("categories") || "[]")).slice(0, 80);
    rules = JSON.parse(String(form.get("rules") || "{}"));
  } catch {
    return json({ error: "Invalid category data." }, 400);
  }

  let extracted = null;
  let method = "local";

  if (aiConfigured()) {
    try {
      const ai = await readReceiptWithAi({ bytes, mimeType, categories });
      extracted = {
        merchant: String(ai.merchant || "Receipt").slice(0, 80),
        amount: roundMoney(ai.amount),
        date: /^\d{4}-\d{2}-\d{2}$/.test(ai.date) ? ai.date : todayIso(),
        categoryName: String(ai.category || ""),
        raw: ""
      };
      method = "ai";
    } catch {
      extracted = null;
    }
  }

  if (!extracted) {
    try {
      const local = await readReceiptLocally({
        bytes,
        mimeType,
        filename: file.name
      });
      extracted = local;
      method = local.method;
    } catch {
      extracted = {
        merchant: String(file.name || "Receipt").replace(/\.[^.]+$/, ""),
        amount: 0,
        date: todayIso(),
        raw: "",
        needsAmount: true
      };
      method = "filename";
    }
  }

  let classification = classifyTransaction({
    merchant: extracted.merchant,
    raw: extracted.raw || extracted.text || "",
    categories,
    rules
  });

  if (extracted.categoryName) {
    const match = categories.find(
      (category) =>
        category.name.toLowerCase() === extracted.categoryName.toLowerCase()
    );
    if (match) {
      classification = { categoryId: match.id, source: "ai", confidence: "high" };
    }
  }

  return json({
    merchant: extracted.merchant,
    amount: extracted.amount,
    date: extracted.date,
    needsAmount: Boolean(extracted.needsAmount) || !extracted.amount,
    categoryId: classification.categoryId,
    classification: classification.source,
    method,
    aiEnabled: aiConfigured()
  });
}
