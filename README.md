# Ledger

Ledger is a personal monthly budget. Lay out categories and amounts, drop in spending by typing, pasting, or uploading a receipt, and see what each category has left.

The GitHub repository name is unchanged. The app itself is Ledger.

## What it does

- Build a monthly budget from categories such as rent, groceries, dining out, transport, and subscriptions.
- Add transactions quickly: type one line, paste several, or drop a receipt image or PDF.
- Classify each item with remembered merchant rules and keywords. Correct a category in one click; that correction is remembered.
- If `ANTHROPIC_API_KEY` is set, Ledger can also use AI to classify unmatched items and read receipts. The app still works without a key.
- Review spent versus budgeted by month, with remaining amounts, progress bars, over-budget highlighting, and a category filter.

## Data

Budget data is stored in Postgres when `DATABASE_URL` is set, and in a local PGlite database otherwise. Each signed-in viewer has a separate store. The first visit is seeded with obviously fake demo data.

This is personal financial data. Do not commit real transactions, receipts, or API keys.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Optional AI

Set `ANTHROPIC_API_KEY` in the host environment or app secrets. Never put a real key in the repository. Without the key, classification stays rule-based and receipts are read with PDF text extraction or local OCR.

## Build

```bash
npm run build
npm start
```
