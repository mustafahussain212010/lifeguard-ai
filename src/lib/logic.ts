import {
  addMonths,
  addYears,
  differenceInCalendarDays,
  format,
  parseISO,
  subMonths,
} from "date-fns";

export type Cycle = "monthly" | "yearly";
export type WarrantyStatus = "active" | "expiring" | "expired";
export type ReminderState = "upcoming" | "overdue" | "completed";

/** Whole calendar days from today to the given date (negative when it has passed). */
export function daysUntil(date: string, now: Date = new Date()): number {
  return differenceInCalendarDays(parseISO(date), now);
}

export function warrantyStatus(
  expiryDate: string,
  now: Date = new Date(),
  warnDays = 30,
): WarrantyStatus {
  const days = daysUntil(expiryDate, now);
  if (days < 0) return "expired";
  return days <= warnDays ? "expiring" : "active";
}

function span(days: number): string {
  if (days < 60) return `${days} day${days === 1 ? "" : "s"}`;
  if (days < 730) return `${Math.round(days / 30.44)} months`;
  return `${(days / 365.25).toFixed(1)} years`;
}

export function remainingLabel(days: number): string {
  if (days < 0) return `Expired ${span(-days)} ago`;
  if (days === 0) return "Expires today";
  return `${span(days)} left`;
}

export function dueLabel(days: number): string {
  if (days < 0) return `${span(-days)} ago`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${span(days)}`;
}

/** The next charge date on or after today, rolling the saved date forward by its cycle. */
export function nextRenewal(renewalDate: string, cycle: Cycle, now: Date = new Date()): string {
  let date = parseISO(renewalDate);
  for (let i = 0; i < 1200 && differenceInCalendarDays(date, now) < 0; i++) {
    date = cycle === "monthly" ? addMonths(date, 1) : addYears(date, 1);
  }
  return format(date, "yyyy-MM-dd");
}

export function monthlyCost(price: number, cycle: Cycle): number {
  return cycle === "yearly" ? price / 12 : price;
}

export function reminderState(
  reminder: { dueAt: string; completed: boolean },
  now: Date = new Date(),
): ReminderState {
  if (reminder.completed) return "completed";
  return parseISO(reminder.dueAt).getTime() < now.getTime() ? "overdue" : "upcoming";
}

export function monthKey(date: Date | string): string {
  return typeof date === "string" ? date.slice(0, 7) : format(date, "yyyy-MM");
}

export interface MonthTotals {
  income: number;
  expense: number;
  byCategory: { category: string; amount: number }[];
}

export function monthTotals(
  transactions: { type: "income" | "expense"; amount: number; category: string; date: string }[],
  key: string,
): MonthTotals {
  let income = 0;
  let expense = 0;
  const categories = new Map<string, number>();
  for (const t of transactions) {
    if (monthKey(t.date) !== key) continue;
    if (t.type === "income") income += t.amount;
    else {
      expense += t.amount;
      categories.set(t.category, (categories.get(t.category) ?? 0) + t.amount);
    }
  }
  const byCategory = [...categories]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
  return { income, expense, byCategory };
}

export function lastMonths(count: number, now: Date = new Date()): { key: string; label: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const date = subMonths(now, count - 1 - i);
    return { key: format(date, "yyyy-MM"), label: format(date, "MMM") };
  });
}
