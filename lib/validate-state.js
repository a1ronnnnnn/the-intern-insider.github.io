import { roundMoney } from "./money.js";

const MAX_CATEGORIES = 80;
const MAX_TRANSACTIONS = 4000;
const MAX_RULES = 2000;

function asString(value, max = 120) {
  return String(value ?? "")
    .trim()
    .slice(0, max);
}

export function sanitizeState(input) {
  if (!input || typeof input !== "object") {
    throw new Error("Invalid budget payload.");
  }

  const categories = Array.isArray(input.categories) ? input.categories : [];
  const transactions = Array.isArray(input.transactions) ? input.transactions : [];
  const rules = input.rules && typeof input.rules === "object" ? input.rules : {};

  if (categories.length > MAX_CATEGORIES) {
    throw new Error("Too many categories.");
  }
  if (transactions.length > MAX_TRANSACTIONS) {
    throw new Error("Too many transactions.");
  }
  if (Object.keys(rules).length > MAX_RULES) {
    throw new Error("Too many merchant rules.");
  }

  const cleanCategories = categories.map((category) => ({
    id: asString(category.id, 64),
    name: asString(category.name, 60) || "Untitled",
    amount: Math.max(0, roundMoney(category.amount))
  }));

  const categoryIds = new Set(cleanCategories.map((category) => category.id));

  const cleanTransactions = transactions.map((transaction) => ({
    id: asString(transaction.id, 64),
    merchant: asString(transaction.merchant, 80) || "Unknown merchant",
    amount: Math.max(0, roundMoney(transaction.amount)),
    date: asString(transaction.date, 10),
    categoryId: categoryIds.has(transaction.categoryId) ? transaction.categoryId : null,
    source: asString(transaction.source, 20) || "typed",
    classification: asString(transaction.classification, 20) || "none",
    note: asString(transaction.note, 200)
  }));

  const cleanRules = {};
  for (const [merchant, categoryId] of Object.entries(rules)) {
    const key = asString(merchant, 80).toLowerCase();
    if (key && categoryIds.has(categoryId)) {
      cleanRules[key] = categoryId;
    }
  }

  return {
    version: 1,
    isDemo: Boolean(input.isDemo),
    selectedMonth: /^\d{4}-\d{2}$/.test(input.selectedMonth)
      ? input.selectedMonth
      : new Date().toISOString().slice(0, 7),
    categories: cleanCategories,
    transactions: cleanTransactions,
    rules: cleanRules
  };
}
