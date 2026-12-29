import { todayIso } from "./months.js";
import { roundMoney } from "./money.js";

const MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12
};

function pad(value) {
  return String(value).padStart(2, "0");
}

function isoFromParts(year, month, day) {
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

function expandYear(year, fallbackYear) {
  if (year >= 100) return year;
  return year + (fallbackYear >= 2000 ? 2000 : 1900);
}

export function extractDate(text, fallbackDate = todayIso()) {
  const fallbackYear = Number(fallbackDate.slice(0, 4));
  const source = String(text || "");

  const iso = source.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const value = isoFromParts(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (value) return { date: value, matched: iso[0] };
  }

  const usMatches = source.matchAll(
    /\b(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?\b/g
  );
  for (const us of usMatches) {
    const separator = us[0].includes("/") ? "/" : us[0].includes("-") ? "-" : ".";
    if (separator === "." && !us[3]) continue;
    const month = Number(us[1]);
    const day = Number(us[2]);
    const year = us[3] ? expandYear(Number(us[3]), fallbackYear) : fallbackYear;
    const value = isoFromParts(year, month, day);
    if (value) return { date: value, matched: us[0] };
  }

  const named = source.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,?\s*(20\d{2}))?\b/i
  );
  if (named) {
    const month = MONTHS[named[1].toLowerCase()];
    const day = Number(named[2]);
    const year = named[3] ? Number(named[3]) : fallbackYear;
    const value = isoFromParts(year, month, day);
    if (value) return { date: value, matched: named[0] };
  }

  return { date: fallbackDate, matched: "" };
}

export function extractAmount(text) {
  const source = String(text || "");
  const matches = [
    ...source.matchAll(
      /(?:^|[^\w.])(-)?\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?(?!\d)/g
    )
  ];
  if (matches.length === 0) return null;

  const preferred =
    [...matches].reverse().find((match) => match[3] !== undefined || match[0].includes("$")) ||
    matches[matches.length - 1];

  const sign = preferred[1] ? -1 : 1;
  const whole = preferred[2].replace(/,/g, "");
  const cents = preferred[3] ?? "00";
  const amount = sign * Number(`${whole}.${cents}`);
  if (!Number.isFinite(amount) || amount === 0) return null;
  return { amount: roundMoney(Math.abs(amount)), matched: preferred[0].trim() };
}

function cleanMerchant(text) {
  return String(text || "")
    .replace(/[,|]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–:]+|[\s\-–:]+$/g, "")
    .trim();
}

export function parseTransactionLine(line, fallbackDate = todayIso()) {
  const raw = String(line || "").trim();
  if (!raw) return null;

  const dateInfo = extractDate(raw, fallbackDate);
  let remainder = dateInfo.matched ? raw.replace(dateInfo.matched, " ") : raw;
  const amountInfo = extractAmount(remainder);
  if (!amountInfo) return null;
  remainder = remainder.replace(amountInfo.matched, " ");
  const merchant = cleanMerchant(remainder) || "Unknown merchant";

  return {
    merchant,
    amount: amountInfo.amount,
    date: dateInfo.date,
    raw
  };
}

export function parseTransactionText(text, fallbackDate = todayIso()) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => parseTransactionLine(line, fallbackDate))
    .filter(Boolean);
}

export function parseReceiptText(text, fallbackDate = todayIso()) {
  const source = String(text || "").trim();
  if (!source) return null;

  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const dateInfo = extractDate(source, fallbackDate);
  const totalLine =
    [...lines].reverse().find((line) => /\b(total|amount due|balance due|grand total)\b/i.test(line)) ||
    "";
  const amountInfo = extractAmount(totalLine) || extractAmount(source);
  if (!amountInfo) {
    return {
      merchant: cleanMerchant(lines[0] || "Receipt") || "Receipt",
      amount: 0,
      date: dateInfo.date,
      raw: source,
      needsAmount: true
    };
  }

  const merchantLine =
    lines.find(
      (line) =>
        !extractAmount(line) &&
        !/\b(receipt|invoice|thank you|tel|phone|www\.|http)\b/i.test(line) &&
        line.length > 2
    ) || "Receipt";

  return {
    merchant: cleanMerchant(merchantLine).slice(0, 80) || "Receipt",
    amount: amountInfo.amount,
    date: dateInfo.date,
    raw: source,
    needsAmount: false
  };
}
