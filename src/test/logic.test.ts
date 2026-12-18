import { describe, expect, it } from "vitest";

import {
  monthTotals,
  monthlyCost,
  nextRenewal,
  reminderState,
  warrantyStatus,
} from "@/lib/logic";

const now = new Date(2026, 11, 18, 12, 0);

describe("warranty status", () => {
  it("is expired once the expiry date has passed", () => {
    expect(warrantyStatus("2026-12-17", now)).toBe("expired");
  });
  it("is expiring soon inside the warning window, the last day included", () => {
    expect(warrantyStatus("2026-12-18", now)).toBe("expiring");
    expect(warrantyStatus("2027-01-17", now, 30)).toBe("expiring");
  });
  it("is active beyond the warning window", () => {
    expect(warrantyStatus("2027-01-18", now, 30)).toBe("active");
  });
});

describe("reminders", () => {
  it("is overdue when its time has passed and it is not done", () => {
    expect(reminderState({ dueAt: "2026-12-18T09:00", completed: false }, now)).toBe("overdue");
  });
  it("is upcoming when its time is still ahead", () => {
    expect(reminderState({ dueAt: "2026-12-18T15:00", completed: false }, now)).toBe("upcoming");
  });
  it("stays completed whatever its time", () => {
    expect(reminderState({ dueAt: "2026-12-01T09:00", completed: true }, now)).toBe("completed");
  });
});

describe("subscriptions", () => {
  it("spreads a yearly price over twelve months", () => {
    expect(monthlyCost(120, "yearly")).toBe(10);
    expect(monthlyCost(15, "monthly")).toBe(15);
  });
  it("rolls a past renewal date forward to the next charge", () => {
    expect(nextRenewal("2026-10-05", "monthly", now)).toBe("2027-01-05");
    expect(nextRenewal("2025-03-02", "yearly", now)).toBe("2027-03-02");
    expect(nextRenewal("2026-12-18", "monthly", now)).toBe("2026-12-18");
  });
});

describe("monthly totals", () => {
  it("adds income and expenses for the chosen month only", () => {
    const totals = monthTotals(
      [
        { type: "income", amount: 1000, category: "Salary", date: "2026-12-01" },
        { type: "expense", amount: 200, category: "Food", date: "2026-12-03" },
        { type: "expense", amount: 50, category: "Food", date: "2026-12-09" },
        { type: "expense", amount: 400, category: "Housing", date: "2026-12-02" },
        { type: "expense", amount: 999, category: "Food", date: "2026-11-30" },
      ],
      "2026-12",
    );
    expect(totals.income).toBe(1000);
    expect(totals.expense).toBe(650);
    expect(totals.byCategory).toEqual([
      { category: "Housing", amount: 400 },
      { category: "Food", amount: 250 },
    ]);
  });
});
