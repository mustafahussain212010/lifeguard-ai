import { createFileRoute } from "@tanstack/react-router";
import { addMonths, format, parseISO } from "date-fns";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, PiggyBank, Plus, Receipt, Target, Trash2, Wallet } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { chartTooltip } from "@/components/app/snapshot";
import { ConfirmDialog, EmptyState, Field, PageHeader, SelectField, StatCard, Tabs } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, budgets, logActivity, transactions, uid, useMoney, useStore, type Transaction } from "@/lib/data";
import { fmtDate, newSearch, pageHead, todayStr } from "@/lib/format";
import { lastMonths, monthKey, monthTotals } from "@/lib/logic";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/expenses")({
  validateSearch: newSearch,
  head: () => pageHead("Expense Manager", "Record income and expenses, set monthly budgets and analyze your spending."),
  component: Expenses,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function TransactionDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [type, setType] = useState<Transaction["type"]>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const categories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  useEffect(() => {
    if (!open) return;
    setType("expense");
    setAmount("");
    setCategory(EXPENSE_CATEGORIES[0]);
    setDate(todayStr());
    setNote("");
    setErrors({});
  }, [open]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const value = Number(amount);
    if (!amount || Number.isNaN(value) || value <= 0) next["amount"] = "Enter an amount greater than zero.";
    if (!date) next["date"] = "Choose a date.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const saved = transactions.set((list) => [
      { id: uid(), type, amount: Math.round(value * 100) / 100, category, date, note: note.trim() },
      ...list,
    ]);
    if (!saved) return;
    logActivity("expense", `Recorded ${type}: ${note.trim() || category}`);
    toast.success(type === "expense" ? "Expense added" : "Income added");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add transaction</DialogTitle>
          <DialogDescription>Record money coming in or going out.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Transaction type">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => {
                  setType(t);
                  setCategory(t === "expense" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
                }}
                className={cn(
                  "cursor-pointer rounded-md border px-3 py-2 text-sm font-medium capitalize transition-colors",
                  type === t ? "border-primary bg-primary/12 text-primary" : "border-input text-muted-foreground hover:text-foreground",
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount" htmlFor="t-amount" error={errors["amount"]}>
              <Input id="t-amount" type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Date" htmlFor="t-date" error={errors["date"]}>
              <Input id="t-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <SelectField id="t-category" label="Category" value={category} onChange={setCategory} options={categories} />
          <Field label="Note (optional)" htmlFor="t-note">
            <Input id="t-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Add {type}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BudgetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const saved = useStore(budgets);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setValues(Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, saved[c] === undefined ? "" : String(saved[c])])));
    setError("");
  }, [open, saved]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, number> = {};
    for (const c of EXPENSE_CATEGORIES) {
      const raw = values[c] ?? "";
      if (raw === "") continue;
      const value = Number(raw);
      if (Number.isNaN(value) || value < 0) {
        setError(`Enter a valid amount for ${c}.`);
        return;
      }
      if (value > 0) next[c] = value;
    }
    if (!budgets.set(next)) return;
    toast.success("Budgets saved");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Monthly budgets</DialogTitle>
          <DialogDescription>Set a limit per category. Leave a field empty for no budget.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {EXPENSE_CATEGORIES.map((c) => (
              <Field key={c} label={c} htmlFor={`b-${c}`}>
                <Input
                  id={`b-${c}`}
                  type="number"
                  min="0"
                  step="1"
                  inputMode="decimal"
                  value={values[c] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [c]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save budgets</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Expenses() {
  const search = Route.useSearch();
  const list = useStore(transactions);
  const limits = useStore(budgets);
  const money = useMoney();
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all");
  const [addOpen, setAddOpen] = useState(search.new === true);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  const monthDate = useMemo(() => parseISO(`${month}-01`), [month]);
  const totals = useMemo(() => monthTotals(list, month), [list, month]);
  const previous = useMemo(() => monthTotals(list, monthKey(addMonths(monthDate, -1))), [list, monthDate]);
  const chart = useMemo(
    () =>
      lastMonths(6, monthDate).map(({ key, label }) => {
        const t = monthTotals(list, key);
        return { label, Income: Math.round(t.income), Expenses: Math.round(t.expense) };
      }),
    [list, monthDate],
  );
  const history = list
    .filter((t) => monthKey(t.date) === month && (filter === "all" || t.type === filter))
    .sort((a, b) => b.date.localeCompare(a.date));
  const balance = totals.income - totals.expense;
  const budgetRows = EXPENSE_CATEGORIES.flatMap((c) => {
    const limit = limits[c];
    if (limit === undefined) return [];
    const spent = totals.byCategory.find((x) => x.category === c)?.amount ?? 0;
    return [{ category: c, limit, spent }];
  });
  const shift = (by: number) => setMonth(monthKey(addMonths(monthDate, by)));

  const analysis: string[] = [];
  const top = totals.byCategory[0];
  if (top) analysis.push(`${top.category} is your biggest cost at ${money(top.amount)} (${Math.round((top.amount / totals.expense) * 100)}% of spending).`);
  if (previous.expense > 0 && totals.expense > 0) {
    const change = Math.round(((totals.expense - previous.expense) / previous.expense) * 100);
    analysis.push(change === 0 ? "Spending matches the month before." : `Spending is ${Math.abs(change)}% ${change > 0 ? "higher" : "lower"} than the month before (${money(previous.expense)}).`);
  }
  const over = budgetRows.filter((b) => b.spent > b.limit);
  if (over.length > 0) analysis.push(`Over budget in ${over.map((b) => b.category).join(", ")}.`);
  else if (budgetRows.length > 0 && totals.expense > 0) analysis.push("Every budgeted category is within its limit.");
  if (totals.income > 0) analysis.push(balance >= 0 ? `You kept ${Math.round((balance / totals.income) * 100)}% of your income.` : `You spent ${money(-balance)} more than you earned.`);

  return (
    <>
      <PageHeader title="Expense Manager" description="Income, spending and budgets, month by month.">
        <Button variant="outline" onClick={() => setBudgetOpen(true)}>
          <Target /> Budgets
        </Button>
        <Button onClick={() => setAddOpen(true)}>
          <Plus /> Add transaction
        </Button>
      </PageHeader>

      <div className="mb-4 flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Previous month">
          <ChevronLeft />
        </Button>
        <p className="min-w-36 text-center font-display font-semibold" aria-live="polite">
          {format(monthDate, "MMMM yyyy")}
        </p>
        <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Next month">
          <ChevronRight />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ArrowUpRight} label="Income" value={money(totals.income)} tone="success" />
        <StatCard icon={ArrowDownRight} label="Expenses" value={money(totals.expense)} tone="warning" />
        <StatCard icon={Wallet} label="Balance" value={money(balance)} tone={balance >= 0 ? "primary" : "danger"} />
        <StatCard
          icon={PiggyBank}
          label="Savings rate"
          value={totals.income > 0 ? `${Math.round((balance / totals.income) * 100)}%` : "—"}
          tone="brand"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="glass rounded-xl p-5">
          <h2 className="text-base font-semibold">Six-month trend</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} barGap={4}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis width={48} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <Tooltip {...chartTooltip} formatter={(value) => money(Number(value))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Income" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass rounded-xl p-5">
          <h2 className="text-base font-semibold">Spending by category</h2>
          {totals.byCategory.length === 0 ? (
            <p className="py-20 text-center text-sm text-muted-foreground">No expenses this month.</p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={totals.byCategory} dataKey="amount" nameKey="category" innerRadius={52} outerRadius={84} paddingAngle={2} stroke="none">
                    {totals.byCategory.map((c, i) => (
                      <Cell key={c.category} fill={COLORS[i % COLORS.length] ?? "var(--chart-1)"} />
                    ))}
                  </Pie>
                  <Tooltip {...chartTooltip} formatter={(value) => money(Number(value))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="glass rounded-xl p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Monthly budgets</h2>
            <Button variant="ghost" size="sm" onClick={() => setBudgetOpen(true)}>
              Edit budgets
            </Button>
          </div>
          {budgetRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No budgets set yet.</p>
          ) : (
            <ul className="mt-3 space-y-4">
              {budgetRows.map((b) => {
                const pct = Math.min(100, (b.spent / b.limit) * 100);
                const isOver = b.spent > b.limit;
                return (
                  <li key={b.category}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{b.category}</span>
                      <span className={isOver ? "font-semibold text-destructive" : "text-muted-foreground"}>
                        {money(b.spent)} of {money(b.limit)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className={cn("h-full transition-all duration-500", isOver ? "bg-destructive" : pct > 80 ? "bg-warning" : "bg-primary")} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="glass rounded-xl p-5">
          <h2 className="text-base font-semibold">Spending analysis</h2>
          {analysis.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Add transactions for this month to see an analysis.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {analysis.map((line) => (
                <li key={line} className="flex gap-2.5 text-sm text-muted-foreground">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  {line}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Transaction history</h2>
          <Tabs
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: "all", label: "All" },
              { value: "income", label: "Income" },
              { value: "expense", label: "Expenses" },
            ]}
          />
        </div>
        {history.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No transactions"
            description="Nothing recorded for this month and filter yet."
            action={
              <Button onClick={() => setAddOpen(true)}>
                <Plus /> Add transaction
              </Button>
            }
          />
        ) : (
          <ul className="glass divide-y divide-border rounded-xl">
            {history.map((t) => (
              <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3">
                <span className={cn("grid size-8 place-items-center rounded-lg", t.type === "income" ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}>
                  {t.type === "income" ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{t.note || t.category}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t.category} · {fmtDate(t.date)}
                  </p>
                </div>
                <p className={cn("text-sm font-semibold tabular-nums", t.type === "income" ? "text-success" : "text-foreground")}>
                  {t.type === "income" ? "+" : "−"}
                  {money(t.amount)}
                </p>
                <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Delete ${t.note || t.category}`} onClick={() => setDeleting(t)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <TransactionDialog open={addOpen} onOpenChange={setAddOpen} />
      <BudgetDialog open={budgetOpen} onOpenChange={setBudgetOpen} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this transaction?"
        description={`“${deleting?.note || deleting?.category || ""}” will be removed from your history.`}
        onConfirm={() => {
          if (deleting) {
            transactions.set((all) => all.filter((t) => t.id !== deleting.id));
            toast.success("Transaction deleted");
          }
          setDeleting(null);
        }}
      />
    </>
  );
}
