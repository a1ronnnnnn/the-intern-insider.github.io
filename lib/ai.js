import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-sonnet-4-6";

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

function client() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

function extractJson(text) {
  const source = String(text || "").trim();
  const fenced = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : source;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("Model did not return JSON.");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

export async function classifyWithAi({ merchant, amount, date, raw, categories }) {
  const names = categories.map((category) => category.name);
  const response = await client().messages.create({
    model: MODEL,
    max_tokens: 200,
    system:
      "Classify a personal budget transaction into exactly one of the given category names. Reply with JSON only: {\"category\":\"...\"}. Use Uncategorized if none fit.",
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          merchant,
          amount,
          date,
          raw,
          categories: names
        })
      }
    ]
  });

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  const parsed = extractJson(text);
  const categoryName = String(parsed.category || "").trim();
  const match =
    categories.find(
      (category) => category.name.toLowerCase() === categoryName.toLowerCase()
    ) || null;
  return match;
}

export async function readReceiptWithAi({ bytes, mimeType, categories }) {
  const mediaType = mimeType === "application/pdf" ? "application/pdf" : mimeType;
  const data = Buffer.from(bytes).toString("base64");
  const fileBlock =
    mimeType === "application/pdf"
      ? {
          type: "document",
          source: { type: "base64", media_type: "application/pdf", data }
        }
      : {
          type: "image",
          source: { type: "base64", media_type: mediaType, data }
        };

  const response = await client().messages.create({
    model: MODEL,
    max_tokens: 400,
    system:
      "Read a receipt and extract one transaction. Reply with JSON only: {\"merchant\":\"...\",\"amount\":0.00,\"date\":\"YYYY-MM-DD\",\"category\":\"...\"}. Amount is a positive number. Date may be empty if unknown. Category must be one of the provided names.",
    messages: [
      {
        role: "user",
        content: [
          fileBlock,
          {
            type: "text",
            text: `Categories: ${categories.map((category) => category.name).join(", ")}`
          }
        ]
      }
    ]
  });

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  return extractJson(text);
}
