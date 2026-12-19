import { useMemo } from "react";

import type { Snapshot } from "@/lib/assistant";
import {
  budgets,
  docs,
  reminders,
  settings,
  subscriptions,
  transactions,
  useMoney,
  useStore,
  warranties,
} from "@/lib/data";

/** Everything the dashboard and the assistant read, kept in step with the saved data. */
export function useSnapshot(): Snapshot {
  const d = useStore(docs);
  const w = useStore(warranties);
  const t = useStore(transactions);
  const b = useStore(budgets);
  const s = useStore(subscriptions);
  const r = useStore(reminders);
  const { warnDays } = useStore(settings);
  const money = useMoney();
  return useMemo(
    () => ({
      docs: d,
      warranties: w,
      transactions: t,
      budgets: b,
      subscriptions: s,
      reminders: r,
      warnDays,
      money,
      now: new Date(),
    }),
    [d, w, t, b, s, r, warnDays, money],
  );
}

export const chartTooltip = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    fontSize: 12,
    color: "var(--popover-foreground)",
  },
  itemStyle: { color: "var(--popover-foreground)" },
  cursor: { fill: "oklch(1 0 0 / 4%)" },
} as const;
