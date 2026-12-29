"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Receipt,
  Trash2,
  Wallet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { classifyTransaction, rememberRule } from "@/lib/classify";
import { createEmptyState } from "@/lib/demo-data";
import { createId } from "@/lib/ids";
import { formatMoney, roundMoney } from "@/lib/money";
import {
  currentMonthKey,
  formatMonthLabel,
  monthFromDate,
  shiftMonth,
  todayIso
} from "@/lib/months";
import { parseTransactionText } from "@/lib/parse-transactions";

async function readJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

export function LedgerApp() {
  const [state, setState] = useState(null);
  const [status, setStatus] = useState({ aiEnabled: false, viewer: null });
  const [entry, setEntry] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const saveTimer = useRef(null);
  const fileInput = useRef(null);
  const entryRef = useRef(null);
  const didFocusEntry = useRef(false);
  const stateRef = useRef(null);
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [stateRes, statusRes] = await Promise.all([
          fetch("/api/state"),
          fetch("/api/status")
        ]);
        const stateData = await readJson(stateRes);
        const statusData = await readJson(statusRes);
        if (!cancelled) {
          setState(stateData.state);
          setStatus(statusData);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load Ledger.");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (state && !didFocusEntry.current) {
      didFocusEntry.current = true;
      entryRef.current?.focus();
    }
  }, [state]);

  function persist(next) {
    setState(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await readJson(
          await fetch("/api/state", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ state: next })
          })
        );
      } catch (err) {
        setError(err.message || "Could not save.");
      }
    }, 250);
  }

  const month = state?.selectedMonth || currentMonthKey();
  const monthTransactions = useMemo(() => {
    if (!state) return [];
    return state.transactions
      .filter((transaction) => monthFromDate(transaction.date) === month)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [state, month]);

  const visibleTransactions = useMemo(() => {
    if (filter === "all") return monthTransactions;
    if (filter === "uncategorized") {
      return monthTransactions.filter((transaction) => !transaction.categoryId);
    }
    return monthTransactions.filter((transaction) => transaction.categoryId === filter);
  }, [monthTransactions, filter]);

  const summary = useMemo(() => {
    if (!state) return [];
    return state.categories.map((category) => {
      const spent = monthTransactions
        .filter((transaction) => transaction.categoryId === category.id)
        .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0);
      const budgeted = Number(category.amount || 0);
      return {
        ...category,
        spent: roundMoney(spent),
        remaining: roundMoney(budgeted - spent),
        over: spent > budgeted && budgeted > 0,
        ratio: budgeted > 0 ? Math.min(spent / budgeted, 1.25) : spent > 0 ? 1 : 0
      };
    });
  }, [state, monthTransactions]);

  const totals = useMemo(() => {
    const budgeted = summary.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    const spent = monthTransactions.reduce(
      (sum, transaction) => sum + Number(transaction.amount || 0),
      0
    );
    return {
      budgeted: roundMoney(budgeted),
      spent: roundMoney(spent),
      remaining: roundMoney(budgeted - spent)
    };
  }, [summary, monthTransactions]);

  async function classifyOne(parsed, current) {
    const local = classifyTransaction({
      merchant: parsed.merchant,
      raw: parsed.raw,
      categories: current.categories,
      rules: current.rules
    });
    if (local.confidence !== "low" || !status.aiEnabled) {
      return local;
    }
    try {
      const result = await readJson(
        await fetch("/api/classify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            merchant: parsed.merchant,
            amount: parsed.amount,
            date: parsed.date,
            raw: parsed.raw,
            categories: current.categories,
            rules: current.rules
          })
        })
      );
      return result;
    } catch {
      return local;
    }
  }

  async function addParsed(parsedList, source) {
    if (!state || parsedList.length === 0) return;
    setBusy(source === "receipt" ? "Reading receipt..." : "Adding...");
    setError("");
    try {
      let next = { ...state, isDemo: false, transactions: [...state.transactions] };
      for (const parsed of parsedList) {
        const classified = await classifyOne(parsed, next);
        next.transactions.unshift({
          id: createId("tx"),
          merchant: parsed.merchant,
          amount: parsed.amount,
          date: parsed.date,
          categoryId: classified.categoryId,
          source,
          classification: classified.source,
          note: parsed.needsAmount ? "Add the amount from this receipt." : ""
        });
      }
      persist(next);
      setEntry("");
    } finally {
      setBusy("");
      entryRef.current?.focus();
    }
  }

  async function submitEntry(text = entry) {
    const parsed = parseTransactionText(text, todayIso());
    if (parsed.length === 0) {
      setError("Type a merchant and amount, for example Sample Grocer 18.40.");
      return;
    }
    await addParsed(parsed, text.includes("\n") ? "paste" : "typed");
  }

  async function handleReceipt(file) {
    const current = stateRef.current;
    if (!file || !current) return;
    setBusy("Reading receipt...");
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("categories", JSON.stringify(current.categories));
      form.set("rules", JSON.stringify(current.rules));
      const result = await readJson(
        await fetch("/api/receipt", { method: "POST", body: form })
      );
      const latest = stateRef.current || current;
      const next = {
        ...latest,
        isDemo: false,
        transactions: [
          {
            id: createId("tx"),
            merchant: result.merchant,
            amount: result.amount || 0,
            date: result.date,
            categoryId: result.categoryId,
            source: "receipt",
            classification: result.classification,
            note: result.needsAmount ? "Add the amount from this receipt." : ""
          },
          ...latest.transactions
        ]
      };
      persist(next);
    } catch (err) {
      setError(err.message || "Could not read that receipt.");
    } finally {
      setBusy("");
      entryRef.current?.focus();
    }
  }

  function updateCategory(transactionId, categoryId) {
    const transaction = state.transactions.find((item) => item.id === transactionId);
    if (!transaction) return;
    persist({
      ...state,
      isDemo: false,
      rules: rememberRule(state.rules, transaction.merchant, categoryId),
      transactions: state.transactions.map((item) =>
        item.id === transactionId
          ? { ...item, categoryId, classification: "manual" }
          : item
      )
    });
  }

  function updateTransaction(transactionId, patch) {
    persist({
      ...state,
      isDemo: false,
      transactions: state.transactions.map((item) =>
        item.id === transactionId ? { ...item, ...patch } : item
      )
    });
  }

  function removeTransaction(transactionId) {
    persist({
      ...state,
      isDemo: false,
      transactions: state.transactions.filter((item) => item.id !== transactionId)
    });
  }

  function updateBudgetCategory(categoryId, patch) {
    persist({
      ...state,
      isDemo: false,
      categories: state.categories.map((category) =>
        category.id === categoryId ? { ...category, ...patch } : category
      )
    });
  }

  function addCategory() {
    persist({
      ...state,
      isDemo: false,
      categories: [
        ...state.categories,
        { id: createId("cat"), name: "New category", amount: 0 }
      ]
    });
    setEditingBudget(true);
  }

  function removeCategory(categoryId) {
    persist({
      ...state,
      isDemo: false,
      categories: state.categories.filter((category) => category.id !== categoryId),
      transactions: state.transactions.map((transaction) =>
        transaction.categoryId === categoryId
          ? { ...transaction, categoryId: null }
          : transaction
      )
    });
  }

  function startFresh() {
    persist(createEmptyState());
    setFilter("all");
    setEditingBudget(true);
  }

  if (!state) {
    return (
      <main className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-4">
        <p className="text-muted-foreground">{error || "Loading Ledger..."}</p>
      </main>
    );
  }

  return (
    <div
      className="min-h-screen"
      onDragEnter={(event) => {
        event.preventDefault();
        setDragOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) handleReceipt(file);
      }}
    >
      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 sm:py-10">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary">
              <Wallet className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-[0.2em]">Ledger</span>
            </div>
            <h1 className="font-serif text-4xl font-semibold tracking-tight">
              Monthly budget
            </h1>
            <p className="mt-2 max-w-xl text-muted-foreground">
              Drop in spending as it happens. Ledger files each item into a category
              and shows what is left.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                persist({ ...state, selectedMonth: shiftMonth(month, -1) })
              }
              aria-label="Previous month"
            >
              <ChevronLeft />
            </Button>
            <div className="min-w-40 text-center font-medium">
              {formatMonthLabel(month)}
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                persist({ ...state, selectedMonth: shiftMonth(month, 1) })
              }
              aria-label="Next month"
            >
              <ChevronRight />
            </Button>
          </div>
        </header>

        {state.isDemo && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            Showing fake demo data so the screens are easy to try. Clear it before
            entering real spending.
            <Button variant="outline" size="sm" className="ml-3" onClick={startFresh}>
              Start with a blank budget
            </Button>
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {status.viewer?.name && (
            <span>
              {status.viewer.simulated
                ? `Local preview as ${status.viewer.name} (simulated)`
                : status.viewer.name}
            </span>
          )}
          <Badge variant="secondary">
            {status.aiEnabled ? "AI classifier on" : "Rule-based classifier"}
          </Badge>
        </div>

        <Card
          className={`mb-6 border-2 ${dragOver ? "border-primary bg-primary/5" : "border-dashed"}`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Quick add</CardTitle>
            <CardDescription>
              Type a line, paste several, or drop a receipt image or PDF anywhere on
              this page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea
              ref={entryRef}
              value={entry}
              onChange={(event) => setEntry(event.target.value)}
              onPaste={(event) => {
                const text = event.clipboardData.getData("text");
                if (text.includes("\n")) {
                  event.preventDefault();
                  submitEntry(text);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submitEntry();
                }
              }}
              placeholder={"Sample Grocer 18.40\nDemo Transit 3.50 12/28"}
              className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-3 text-base outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => submitEntry()} disabled={!entry.trim() || Boolean(busy)}>
                {busy ? <Loader2 className="animate-spin" /> : <Plus />}
                Add
              </Button>
              <Button
                variant="outline"
                onClick={() => fileInput.current?.click()}
                disabled={Boolean(busy)}
              >
                <Receipt />
                Add receipt
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) handleReceipt(file);
                  event.target.value = "";
                }}
              />
              {busy && <span className="text-sm text-muted-foreground">{busy}</span>}
            </div>
          </CardContent>
        </Card>

        {error && (
          <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <section className="mb-6 grid gap-3 sm:grid-cols-3">
          <SummaryTile label="Budgeted" value={formatMoney(totals.budgeted)} />
          <SummaryTile label="Spent" value={formatMoney(totals.spent)} />
          <SummaryTile
            label="Remaining"
            value={formatMoney(totals.remaining)}
            warn={totals.remaining < 0}
          />
        </section>

        <Card className="mb-6">
          <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>This month</CardTitle>
              <CardDescription>Spent versus the amount you set for each category.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditingBudget((value) => !value)}>
                {editingBudget ? "Done" : "Edit budget"}
              </Button>
              <Button variant="outline" size="sm" onClick={addCategory}>
                Add category
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {summary.map((row) => (
              <div key={row.id} className="space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  {editingBudget ? (
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Input
                        value={row.name}
                        onChange={(event) =>
                          updateBudgetCategory(row.id, { name: event.target.value })
                        }
                        className="min-w-0 flex-1 sm:max-w-48"
                      />
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.amount}
                        onChange={(event) =>
                          updateBudgetCategory(row.id, {
                            amount: Number(event.target.value)
                          })
                        }
                        className="w-24 shrink-0 sm:w-32"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeCategory(row.id)}
                        aria-label={`Remove ${row.name}`}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  ) : (
                    <button
                      className="text-left font-medium"
                      onClick={() => setFilter(row.id)}
                    >
                      {row.name}
                    </button>
                  )}
                  <div className={`text-sm ${row.over ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
                    {formatMoney(row.spent)} / {formatMoney(row.amount)}
                    <span className="ml-2">
                      {row.remaining >= 0
                        ? `${formatMoney(row.remaining)} left`
                        : `${formatMoney(Math.abs(row.remaining))} over`}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full ${row.over ? "bg-destructive" : "bg-primary"}`}
                    style={{ width: `${Math.min(row.ratio, 1) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Transactions</CardTitle>
                <CardDescription>
                  Tap a category to correct it. Ledger remembers the merchant next time.
                </CardDescription>
              </div>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All categories</option>
                {state.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleTransactions.length === 0 && (
              <p className="text-sm text-muted-foreground">No transactions in this view.</p>
            )}
            {visibleTransactions.map((transaction) => (
              <div
                key={transaction.id}
                className="rounded-xl border bg-background/70 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium">{transaction.merchant}</div>
                    <div className="text-sm text-muted-foreground">
                      {transaction.date} · {transaction.source}
                      {transaction.classification ? ` · ${transaction.classification}` : ""}
                    </div>
                    {transaction.note && (
                      <div className="mt-1 text-sm text-amber-800">{transaction.note}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={transaction.amount}
                      onChange={(event) =>
                        updateTransaction(transaction.id, {
                          amount: Number(event.target.value),
                          note: ""
                        })
                      }
                      className="w-28"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeTransaction(transaction.id)}
                      aria-label={`Delete ${transaction.merchant}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {state.categories.map((category) => (
                    <button
                      key={category.id}
                      onClick={() => updateCategory(transaction.id, category.id)}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        transaction.categoryId === category.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-secondary/60"
                      }`}
                    >
                      {category.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function SummaryTile({ label, value, warn = false }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className={`mt-1 text-2xl font-semibold ${warn ? "text-destructive" : ""}`}>
          {value}
        </div>
      </CardContent>
    </Card>
  );
}
