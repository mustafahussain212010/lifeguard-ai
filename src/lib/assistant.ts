// The assistant's "brain". Today it answers from the user's own saved data with
// rule-based replies; replace the body of askAssistant with a call to a hosted
// model later — the chat screen only depends on this one function.
import { format } from "date-fns";

import type { Doc, Reminder, Subscription, Transaction, Warranty } from "./data";
import {
  daysUntil,
  dueLabel,
  monthKey,
  monthTotals,
  monthlyCost,
  nextRenewal,
  remainingLabel,
  reminderState,
  warrantyStatus,
} from "./logic";

export interface Snapshot {
  docs: Doc[];
  warranties: Warranty[];
  transactions: Transaction[];
  budgets: Record<string, number>;
  subscriptions: Subscription[];
  reminders: Reminder[];
  warnDays: number;
  money: (amount: number) => string;
  now: Date;
}

export interface Insight {
  tone: "good" | "warn" | "info";
  title: string;
  text: string;
}

export const SUGGESTED_QUESTIONS = [
  "How am I spending this month?",
  "Which warranties expire soon?",
  "What's coming up this week?",
  "How much do my subscriptions cost?",
  "Help me organize my documents",
];

function previousKey(now: Date) {
  return monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
}

export function buildInsights(s: Snapshot): Insight[] {
  const out: Insight[] = [];
  const current = monthTotals(s.transactions, monthKey(s.now));
  const previous = monthTotals(s.transactions, previousKey(s.now));

  const over = current.byCategory.filter((c) => {
    const limit = s.budgets[c.category];
    return limit !== undefined && c.amount > limit;
  });
  const worst = over[0];
  if (worst) {
    out.push({
      tone: "warn",
      title: `${worst.category} is over budget`,
      text: `You've spent ${s.money(worst.amount)} against a ${s.money(s.budgets[worst.category] ?? 0)} budget this month.`,
    });
  } else if (current.expense > 0 && previous.expense > 0) {
    const change = Math.round(((current.expense - previous.expense) / previous.expense) * 100);
    out.push({
      tone: change > 0 ? "info" : "good",
      title: change > 0 ? "Spending is tracking higher" : "Spending is under control",
      text: `So far this month you've spent ${s.money(current.expense)} — last month's total was ${s.money(previous.expense)}.`,
    });
  }

  const expiring = s.warranties.filter(
    (w) => warrantyStatus(w.expiryDate, s.now, s.warnDays) === "expiring",
  );
  const first = expiring[0];
  if (first) {
    out.push({
      tone: "warn",
      title: `${expiring.length} warrant${expiring.length === 1 ? "y expires" : "ies expire"} soon`,
      text: `${first.product}: ${remainingLabel(daysUntil(first.expiryDate, s.now)).toLowerCase()}. Check it for faults while it's still covered.`,
    });
  }

  const active = s.subscriptions.filter((x) => x.active);
  if (active.length > 0) {
    const monthly = active.reduce((sum, x) => sum + monthlyCost(x.price, x.cycle), 0);
    const priciest = [...active].sort(
      (a, b) => monthlyCost(b.price, b.cycle) - monthlyCost(a.price, a.cycle),
    )[0];
    out.push({
      tone: "info",
      title: `Subscriptions cost ${s.money(Math.round(monthly * 100) / 100)} a month`,
      text: priciest
        ? `${priciest.name} is the largest. That's ${s.money(Math.round(monthly * 12))} over a year across ${active.length} services.`
        : "",
    });
  }

  const overdue = s.reminders.filter((r) => reminderState(r, s.now) === "overdue");
  if (overdue.length > 0) {
    out.push({
      tone: "warn",
      title: `${overdue.length} overdue reminder${overdue.length === 1 ? "" : "s"}`,
      text: `“${overdue[0]?.title ?? ""}” is waiting. Complete it or move it to a new date.`,
    });
  }

  const undescribed = s.docs.filter((d) => !d.description.trim()).length;
  if (undescribed > 0) {
    out.push({
      tone: "info",
      title: "Make documents easier to find",
      text: `${undescribed} document${undescribed === 1 ? " has" : "s have"} no description yet. A short note helps search and summaries.`,
    });
  }
  if (out.length === 0) {
    out.push({
      tone: "good",
      title: "Everything looks calm",
      text: "Add documents, expenses or reminders and insights will appear here.",
    });
  }
  return out.slice(0, 4);
}

function expenseReply(s: Snapshot): string {
  const current = monthTotals(s.transactions, monthKey(s.now));
  const previous = monthTotals(s.transactions, previousKey(s.now));
  if (current.income === 0 && current.expense === 0) {
    return "You haven't recorded any income or expenses this month yet. Add a few in **Expense Manager** and I'll break them down for you.";
  }
  const lines = [
    `Here's **${format(s.now, "MMMM")}** so far:`,
    "",
    `- **Income:** ${s.money(current.income)}`,
    `- **Spent:** ${s.money(current.expense)}`,
    `- **Left over:** ${s.money(current.income - current.expense)}`,
  ];
  if (current.byCategory.length > 0) {
    lines.push("", "**Where it went:**");
    for (const c of current.byCategory.slice(0, 4)) {
      const limit = s.budgets[c.category];
      const budget =
        limit === undefined
          ? ""
          : c.amount > limit
            ? ` — over the ${s.money(limit)} budget`
            : ` — ${s.money(limit - c.amount)} of budget left`;
      lines.push(`- ${c.category}: ${s.money(c.amount)}${budget}`);
    }
  }
  if (previous.expense > 0) {
    lines.push("", `Last month you spent ${s.money(previous.expense)} in total.`);
  }
  return lines.join("\n");
}

function warrantyReply(s: Snapshot): string {
  if (s.warranties.length === 0) {
    return "You haven't added any products yet. Add one in **Warranty Tracker** and I'll watch its expiry date.";
  }
  const groups = { expiring: [] as Warranty[], expired: [] as Warranty[], active: [] as Warranty[] };
  for (const w of s.warranties) groups[warrantyStatus(w.expiryDate, s.now, s.warnDays)].push(w);
  const item = (w: Warranty) =>
    `- **${w.product}** — ${remainingLabel(daysUntil(w.expiryDate, s.now)).toLowerCase()}`;
  const lines: string[] = [];
  if (groups.expiring.length > 0) lines.push("**Expiring soon:**", ...groups.expiring.map(item), "");
  else lines.push(`Nothing expires in the next ${s.warnDays} days.`, "");
  if (groups.expired.length > 0) lines.push("**Already expired:**", ...groups.expired.map(item), "");
  lines.push(`${groups.active.length} other product${groups.active.length === 1 ? " is" : "s are"} still fully covered.`);
  return lines.join("\n");
}

function subscriptionReply(s: Snapshot): string {
  const active = s.subscriptions.filter((x) => x.active);
  if (active.length === 0) {
    return "You have no active subscriptions tracked. Add them in **Subscription Manager** to see what they cost.";
  }
  const monthly = active.reduce((sum, x) => sum + monthlyCost(x.price, x.cycle), 0);
  const upcoming = active
    .map((x) => ({ x, date: nextRenewal(x.renewalDate, x.cycle, s.now) }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);
  return [
    `You have **${active.length} active subscriptions** costing about **${s.money(Math.round(monthly * 100) / 100)} a month** (${s.money(Math.round(monthly * 12))} a year).`,
    "",
    "**Next payments:**",
    ...upcoming.map(
      ({ x, date }) => `- ${x.name}: ${s.money(x.price)} ${dueLabel(daysUntil(date, s.now))}`,
    ),
  ].join("\n");
}

function reminderReply(s: Snapshot): string {
  const open = s.reminders.filter((r) => !r.completed);
  const overdue = open.filter((r) => reminderState(r, s.now) === "overdue");
  const upcoming = open
    .filter((r) => reminderState(r, s.now) === "upcoming")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .slice(0, 5);
  if (open.length === 0) return "You're all caught up — there are no open reminders.";
  const lines: string[] = [];
  if (overdue.length > 0) {
    lines.push("**Overdue:**", ...overdue.map((r) => `- ${r.title} (${dueLabel(daysUntil(r.dueAt.slice(0, 10), s.now))})`), "");
  }
  if (upcoming.length > 0) {
    lines.push("**Coming up:**", ...upcoming.map((r) => `- ${r.title} — ${dueLabel(daysUntil(r.dueAt.slice(0, 10), s.now))}`));
  }
  return lines.join("\n");
}

function documentReply(s: Snapshot, question: string): string {
  if (s.docs.length === 0) {
    return "You haven't saved any documents yet. Upload one in **My Documents** and I can help you find and summarize it.";
  }
  const words = question.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  const match = s.docs.find((d) => {
    const name = d.name.toLowerCase();
    return words.some((w) => name.includes(w) && !["document", "documents", "summary", "summarize"].includes(w));
  });
  if (match) {
    return [
      `**${match.name}**`,
      "",
      `- Category: ${match.category}`,
      `- File: ${match.fileName}`,
      `- Added: ${format(new Date(match.createdAt), "MMM d, yyyy")}`,
      "",
      match.description.trim()
        ? `**Summary from your notes:** ${match.description}`
        : "This document has no description yet. Add one and I'll use it to summarize the document.",
    ].join("\n");
  }
  const counts = new Map<string, number>();
  for (const d of s.docs) counts.set(d.category, (counts.get(d.category) ?? 0) + 1);
  return [
    `You have **${s.docs.length} documents** saved:`,
    "",
    ...[...counts].map(([category, count]) => `- ${category}: ${count}`),
    "",
    "Ask about one by name — for example “summarize my lease agreement”.",
  ].join("\n");
}

function organizeReply(s: Snapshot): string {
  const tips: string[] = [];
  const other = s.docs.filter((d) => d.category === "Other");
  const undescribed = s.docs.filter((d) => !d.description.trim());
  if (other.length > 0) tips.push(`Move ${other.length} document${other.length === 1 ? "" : "s"} out of **Other** into a specific category (${other.slice(0, 2).map((d) => d.name).join(", ")}).`);
  if (undescribed.length > 0) tips.push(`Add a one-line description to ${undescribed.length} document${undescribed.length === 1 ? "" : "s"} so search can find ${undescribed.length === 1 ? "it" : "them"}.`);
  const noReceipt = s.warranties.filter((w) => !w.receiptName);
  if (noReceipt.length > 0) tips.push(`Attach receipts to ${noReceipt.length} warrant${noReceipt.length === 1 ? "y" : "ies"} — you'll need them for a claim.`);
  const unbudgeted = monthTotals(s.transactions, monthKey(s.now)).byCategory.filter((c) => s.budgets[c.category] === undefined);
  if (unbudgeted.length > 0) tips.push(`Set a monthly budget for ${unbudgeted.slice(0, 3).map((c) => c.category).join(", ")}.`);
  if (tips.length === 0) return "Your information is already tidy — every document is categorized and described, and your warranties have receipts.";
  return ["Here's what I'd tidy up first:", "", ...tips.map((t, i) => `${i + 1}. ${t}`)].join("\n");
}

function overviewReply(s: Snapshot): string {
  const insights = buildInsights(s);
  return [
    "Here's a quick look at everything I'm watching for you:",
    "",
    ...insights.map((i) => `- **${i.title}.** ${i.text}`),
    "",
    "You can ask me about your **expenses**, **warranties**, **subscriptions**, **reminders** or **documents**.",
  ].join("\n");
}

export function answer(question: string, s: Snapshot): string {
  const q = question.toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));
  if (has("organiz", "organis", "tidy", "clean up", "recommend")) return organizeReply(s);
  if (has("warrant", "guarantee")) return warrantyReply(s);
  if (has("subscription", "netflix", "renewal", "renew")) return subscriptionReply(s);
  if (has("spend", "spent", "expense", "budget", "income", "money", "saving")) return expenseReply(s);
  if (has("remind", "coming up", "this week", "today", "tomorrow", "overdue", "due", "upcoming")) return reminderReply(s);
  if (has("document", "file", "summar", "find") || s.docs.some((d) => q.includes(d.name.toLowerCase()))) return documentReply(s, question);
  return overviewReply(s);
}

/** Single entry point the chat screen calls. */
export async function askAssistant(question: string, snapshot: Snapshot): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  return answer(question, snapshot);
}
