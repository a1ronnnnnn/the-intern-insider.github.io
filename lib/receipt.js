import { extractText, renderPageAsImage } from "unpdf";
import { createWorker } from "tesseract.js";
import { parseReceiptText } from "./parse-transactions.js";
import { todayIso } from "./months.js";

const MAX_OCR_PAGES = 2;

async function ocrImage(bytes) {
  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(Buffer.from(bytes));
    return result.data?.text || "";
  } finally {
    await worker.terminate();
  }
}

async function readPdf(bytes) {
  const data = new Uint8Array(bytes);
  const extracted = await extractText(data, { mergePages: true });
  const text = String(extracted.text || "").trim();
  if (text.length >= 20) {
    return { text, method: "pdf-text" };
  }

  const pages = Math.min(extracted.totalPages || 1, MAX_OCR_PAGES);
  const chunks = [];
  for (let page = 1; page <= pages; page += 1) {
    const image = await renderPageAsImage(data, page, {
      canvasImport: () => import("@napi-rs/canvas"),
      scale: 2
    });
    chunks.push(await ocrImage(image));
  }
  return { text: chunks.join("\n").trim(), method: "pdf-ocr" };
}

export async function readReceiptLocally({ bytes, mimeType, filename }) {
  let text = "";
  let method = "none";

  if (mimeType === "application/pdf") {
    const pdf = await readPdf(bytes);
    text = pdf.text;
    method = pdf.method;
  } else if (mimeType.startsWith("image/")) {
    text = await ocrImage(bytes);
    method = "image-ocr";
  }

  const parsed = parseReceiptText(text, todayIso());
  if (parsed) {
    return { ...parsed, text, method };
  }

  const fallbackMerchant =
    String(filename || "Receipt")
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim() || "Receipt";

  return {
    merchant: fallbackMerchant,
    amount: 0,
    date: todayIso(),
    raw: text,
    text,
    method,
    needsAmount: true
  };
}
