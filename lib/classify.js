const KEYWORD_GROUPS = [
  {
    names: ["rent", "housing", "mortgage"],
    keywords: ["rent", "landlord", "apartment", "mortgage", "hoa", "lease"]
  },
  {
    names: ["groceries", "grocery", "food"],
    keywords: [
      "grocery",
      "grocer",
      "supermarket",
      "market",
      "trader joe",
      "whole foods",
      "safeway",
      "kroger",
      "aldi",
      "costco",
      "walmart",
      "target",
      "publix",
      "wegmans",
      "food lion",
      "sample grocer",
      "demo market"
    ]
  },
  {
    names: ["dining", "dining out", "restaurants", "eating out"],
    keywords: [
      "restaurant",
      "cafe",
      "coffee",
      "diner",
      "pizza",
      "burger",
      "sushi",
      "taco",
      "grill",
      "bistro",
      "starbucks",
      "chipotle",
      "mcdonald",
      "doordash",
      "uber eats",
      "grubhub",
      "placeholder cafe",
      "demo diner"
    ]
  },
  {
    names: ["transport", "transportation", "transit", "gas"],
    keywords: [
      "uber",
      "lyft",
      "taxi",
      "transit",
      "metro",
      "bus",
      "train",
      "parking",
      "toll",
      "gas",
      "fuel",
      "shell",
      "chevron",
      "exxon",
      "bp",
      "demo transit",
      "sample fuel"
    ]
  },
  {
    names: ["subscriptions", "subscription", "streaming"],
    keywords: [
      "netflix",
      "spotify",
      "hulu",
      "disney",
      "youtube",
      "apple.com",
      "icloud",
      "amazon prime",
      "hbo",
      "max.com",
      "adobe",
      "dropbox",
      "placeholder stream"
    ]
  },
  {
    names: ["utilities", "utility", "bills"],
    keywords: [
      "electric",
      "power",
      "water",
      "utility",
      "internet",
      "comcast",
      "verizon",
      "at&t",
      "t-mobile",
      "pg&e",
      "sample utility"
    ]
  },
  {
    names: ["health", "medical", "pharmacy"],
    keywords: ["pharmacy", "cvs", "walgreens", "clinic", "dental", "doctor", "hospital"]
  },
  {
    names: ["shopping", "household"],
    keywords: ["amazon", "ikea", "home depot", "lowe's", "best buy", "mall"]
  }
];

export function normalizeMerchant(merchant) {
  return String(merchant || "")
    .toLowerCase()
    .replace(/[#*].*$/, "")
    .replace(/\b\d{3,}\b/g, "")
    .replace(/[^a-z0-9&+ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function categoryByName(categories, names) {
  const wanted = names.map((name) => name.toLowerCase());
  return (
    categories.find((category) => wanted.includes(category.name.toLowerCase())) ||
    categories.find((category) =>
      wanted.some((name) => category.name.toLowerCase().includes(name))
    ) ||
    null
  );
}

export function classifyTransaction({ merchant, raw = "", categories, rules = {} }) {
  const normalized = normalizeMerchant(merchant);
  if (normalized && rules[normalized]) {
    const remembered = categories.find((category) => category.id === rules[normalized]);
    if (remembered) {
      return {
        categoryId: remembered.id,
        source: "rule",
        confidence: "high"
      };
    }
  }

  const haystack = `${merchant} ${raw}`.toLowerCase();
  for (const group of KEYWORD_GROUPS) {
    if (group.keywords.some((keyword) => haystack.includes(keyword))) {
      const category = categoryByName(categories, group.names);
      if (category) {
        return {
          categoryId: category.id,
          source: "keyword",
          confidence: "medium"
        };
      }
    }
  }

  const named = categories.find((category) =>
    haystack.includes(category.name.toLowerCase())
  );
  if (named) {
    return {
      categoryId: named.id,
      source: "keyword",
      confidence: "medium"
    };
  }

  const uncategorized =
    categories.find((category) => category.name.toLowerCase() === "uncategorized") ||
    null;

  return {
    categoryId: uncategorized?.id ?? null,
    source: "none",
    confidence: "low"
  };
}

export function rememberRule(rules, merchant, categoryId) {
  const normalized = normalizeMerchant(merchant);
  if (!normalized || !categoryId) return { ...rules };
  return { ...rules, [normalized]: categoryId };
}
