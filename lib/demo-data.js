import { createId } from "./ids.js";
import { currentMonthKey, todayIso } from "./months.js";

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return todayIso(date);
}

export function createStarterCategories() {
  return [
    { id: createId("cat"), name: "Rent", amount: 0 },
    { id: createId("cat"), name: "Groceries", amount: 0 },
    { id: createId("cat"), name: "Dining out", amount: 0 },
    { id: createId("cat"), name: "Transport", amount: 0 },
    { id: createId("cat"), name: "Subscriptions", amount: 0 },
    { id: createId("cat"), name: "Utilities", amount: 0 },
    { id: createId("cat"), name: "Uncategorized", amount: 0 }
  ];
}

export function createDemoState() {
  const categories = [
    { id: "demo_rent", name: "Rent", amount: 1200 },
    { id: "demo_groceries", name: "Groceries", amount: 400 },
    { id: "demo_dining", name: "Dining out", amount: 150 },
    { id: "demo_transport", name: "Transport", amount: 80 },
    { id: "demo_subscriptions", name: "Subscriptions", amount: 40 },
    { id: "demo_utilities", name: "Utilities", amount: 90 },
    { id: "demo_uncat", name: "Uncategorized", amount: 0 }
  ];

  const transactions = [
    {
      id: "demo_tx_1",
      merchant: "Sample Grocer",
      amount: 42.1,
      date: daysAgo(1),
      categoryId: "demo_groceries",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_2",
      merchant: "Placeholder Cafe",
      amount: 11.5,
      date: daysAgo(2),
      categoryId: "demo_dining",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_3",
      merchant: "Demo Transit",
      amount: 3.5,
      date: daysAgo(3),
      categoryId: "demo_transport",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_4",
      merchant: "Placeholder Stream",
      amount: 12.99,
      date: daysAgo(4),
      categoryId: "demo_subscriptions",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_5",
      merchant: "Sample Utility Co",
      amount: 64,
      date: daysAgo(6),
      categoryId: "demo_utilities",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_6",
      merchant: "Demo Market",
      amount: 86.22,
      date: daysAgo(8),
      categoryId: "demo_groceries",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_7",
      merchant: "Demo Diner",
      amount: 28.4,
      date: daysAgo(9),
      categoryId: "demo_dining",
      source: "demo",
      classification: "keyword"
    },
    {
      id: "demo_tx_8",
      merchant: "Placeholder Bistro",
      amount: 130,
      date: daysAgo(5),
      categoryId: "demo_dining",
      source: "demo",
      classification: "keyword"
    }
  ];

  return {
    version: 1,
    isDemo: true,
    selectedMonth: currentMonthKey(),
    categories,
    transactions,
    rules: {
      "sample grocer": "demo_groceries",
      "placeholder cafe": "demo_dining"
    }
  };
}

export function createEmptyState() {
  return {
    version: 1,
    isDemo: false,
    selectedMonth: currentMonthKey(),
    categories: createStarterCategories(),
    transactions: [],
    rules: {}
  };
}
