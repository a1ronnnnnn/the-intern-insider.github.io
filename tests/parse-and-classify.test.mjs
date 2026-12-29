import test from "node:test";
import assert from "node:assert/strict";
import { parseTransactionLine, parseTransactionText } from "../lib/parse-transactions.js";
import { classifyTransaction, rememberRule } from "../lib/classify.js";
import { createDemoState } from "../lib/demo-data.js";

test("parses a typed merchant and amount", () => {
  const parsed = parseTransactionLine("Sample Grocer 18.40", "2026-12-29");
  assert.equal(parsed.merchant, "Sample Grocer");
  assert.equal(parsed.amount, 18.4);
  assert.equal(parsed.date, "2026-12-29");
});

test("parses several pasted lines with dates", () => {
  const parsed = parseTransactionText(
    "Demo Transit 3.50 12/28\nPlaceholder Cafe $11.50 2026-12-27",
    "2026-12-29"
  );
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].merchant, "Demo Transit");
  assert.equal(parsed[0].date, "2026-12-28");
  assert.equal(parsed[1].amount, 11.5);
});

test("classifies with keywords and remembered merchant rules", () => {
  const state = createDemoState();
  const grocery = classifyTransaction({
    merchant: "Sample Grocer",
    categories: state.categories,
    rules: {}
  });
  assert.equal(grocery.categoryId, "demo_groceries");

  const rules = rememberRule({}, "Corner Shop", "demo_dining");
  const remembered = classifyTransaction({
    merchant: "Corner Shop",
    categories: state.categories,
    rules
  });
  assert.equal(remembered.categoryId, "demo_dining");
  assert.equal(remembered.source, "rule");
});

test("demo seed uses obviously fake merchants", () => {
  const state = createDemoState();
  assert.equal(state.isDemo, true);
  assert.ok(state.transactions.every((transaction) => /sample|demo|placeholder/i.test(transaction.merchant)));
});
