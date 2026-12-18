import { Link, createFileRoute } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import {
  AlertTriangle,
  Bell,
  BellPlus,
  Bot,
  CheckCircle2,
  CreditCard,
  FileText,
  FileUp,
  Info,
  Receipt,
  ShieldCheck,
  ShieldPlus,
  Sparkles,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { chartTooltip, useSnapshot } from "@/components/app/snapshot";
import { PageHeader, Pill, StatCard } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { buildInsights } from "@/lib/assistant";
import { activities, useStore, type ActivityKind } from "@/lib/data";
import { fmtDateTime, pageHead } from "@/lib/format";
import { lastMonths, monthKey, monthTotals, reminderState, warrantyStatus } from "@/lib/logic";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("Dashboard", "Your documents, warranties, spending, subscriptions and reminders at a glance."),
  component: Dashboard,
});

const ACTIVITY_ICONS: Record<ActivityKind, LucideIcon> = {
  document: FileText,
  warranty: ShieldCheck,
  expense: Wallet,
  subscription: CreditCard,
  reminder: Bell,
  account: UserRound,
};

const INSIGHT_ICONS = { good: CheckCircle2, warn: AlertTriangle, info: Info } as const;
const INSIGHT_TONES = { good: "text-success", warn: "text-warning", info: "text-primary" } as const;

function Dashboard() {
  const snap = useSnapshot();
  const activity = useStore(activities);
  const { money, now } = snap;

  const totals = monthTotals(snap.transactions, monthKey(now));
  const openReminders = snap.reminders.filter((r) => !r.completed);
  const activeWarranties = snap.warranties.filter(
    (w) => warrantyStatus(w.expiryDate, now, snap.warnDays) !== "expired",
  );
  const activeSubs = snap.subscriptions.filter((s) => s.active);
  const insights = useMemo(() => buildInsights(snap), [snap]);
  const chart = useMemo(
    () =>
      lastMonths(6, now).map(({ key, label }) => {
        const t = monthTotals(snap.transactions, key);
        return { label, Income: Math.round(t.income), Expenses: Math.round(t.expense) };
      }),
    [snap.transactions, now],
  );
  const nextReminders = [...openReminders].sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, 5);

  return (
    <>
      <PageHeader title="Dashboard" description="Everything you're tracking, in one view." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard icon={FileText} label="Saved documents" value={String(snap.docs.length)} />
        <StatCard icon={Bell} label="Upcoming reminders" value={String(openReminders.length)} tone="brand" />
        <StatCard icon={ShieldCheck} label="Active warranties" value={String(activeWarranties.length)} tone="success" />
        <StatCard icon={Wallet} label="Monthly expenses" value={money(totals.expense)} tone="warning" />
        <StatCard icon={CreditCard} label="Active subscriptions" value={String(activeSubs.length)} />
      </div>

      <section aria-labelledby="quick" className="mt-6">
        <h2 id="quick" className="sr-only">
          Quick actions
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/documents" search={{ new: true }}>
              <FileUp /> Upload document
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/expenses" search={{ new: true }}>
              <Receipt /> Add transaction
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/warranties" search={{ new: true }}>
              <ShieldPlus /> Add warranty
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/reminders" search={{ new: true }}>
              <BellPlus /> New reminder
            </Link>
          </Button>
          <Button asChild>
            <Link to="/assistant">
              <Bot /> Ask the assistant
            </Link>
          </Button>
        </div>
      </section>

      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="glass rounded-xl p-5">
          <h2 className="text-base font-semibold">Income and expenses</h2>
          <p className="text-xs text-muted-foreground">Last six months</p>
          {chart.every((m) => m.Income === 0 && m.Expenses === 0) ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No transactions yet. Add one to see your chart.
            </p>
          ) : (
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
          )}
        </section>

        <section className="glass rounded-xl p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Sparkles className="size-4 text-primary" /> AI insights
          </h2>
          <ul className="mt-4 space-y-4">
            {insights.map((insight) => {
              const Icon = INSIGHT_ICONS[insight.tone];
              return (
                <li key={insight.title} className="flex gap-3">
                  <Icon className={`mt-0.5 size-4 shrink-0 ${INSIGHT_TONES[insight.tone]}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{insight.title}</p>
                    <p className="text-sm text-muted-foreground">{insight.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="glass rounded-xl p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Upcoming reminders</h2>
            <Link to="/reminders" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {nextReminders.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nothing scheduled. You're all caught up.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {nextReminders.map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{fmtDateTime(r.dueAt)}</p>
                  </div>
                  {reminderState(r, now) === "overdue" ? (
                    <Pill tone="danger">Overdue</Pill>
                  ) : (
                    <Pill tone="muted">{r.category}</Pill>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass rounded-xl p-5">
          <h2 className="text-base font-semibold">Recent activity</h2>
          {activity.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Your latest changes will show up here.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {activity.slice(0, 6).map((a) => {
                const Icon = ACTIVITY_ICONS[a.kind];
                return (
                  <li key={a.id} className="flex items-start gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm">{a.text}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(a.at), { addSuffix: true })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
