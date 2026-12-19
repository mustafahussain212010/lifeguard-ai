import { format, parseISO } from "date-fns";

export const CURRENCIES = ["USD", "EUR", "GBP", "PKR", "INR", "AED"] as const;

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function fmtDate(date: string): string {
  return format(parseISO(date), "MMM d, yyyy");
}

export function fmtDateTime(date: string): string {
  return format(parseISO(date), "MMM d, yyyy · h:mm a");
}

export function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function pageHead(title: string, description: string) {
  const full = `${title} — LIFEGUARD AI`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

/** Search params for pages that can open their "add" form straight from a link. */
export function newSearch(search: Record<string, unknown>): { new?: boolean } {
  const value = search["new"];
  return value === true || value === "true" || value === 1 ? { new: true } : {};
}

export function todayStr(): string {
  return format(new Date(), "yyyy-MM-dd");
}
