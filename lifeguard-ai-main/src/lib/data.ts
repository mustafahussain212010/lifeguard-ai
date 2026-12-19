// Demo data layer: everything is kept in this browser's localStorage, one set per
// account. Each store exposes get / set / subscribe, so replacing it with a hosted
// database later only touches this file.
import { addDays, format, subDays, subMonths } from "date-fns";
import { useCallback, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { clearFiles } from "./files";
import { formatMoney } from "./format";
import type { Cycle } from "./logic";

export const DOC_CATEGORIES = [
  "Personal Documents",
  "Education",
  "Business",
  "Financial",
  "Property",
  "Other",
] as const;
export const EXPENSE_CATEGORIES = [
  "Housing",
  "Food",
  "Transport",
  "Utilities",
  "Shopping",
  "Health",
  "Entertainment",
  "Education",
  "Other",
] as const;
export const INCOME_CATEGORIES = ["Salary", "Freelance", "Business", "Investments", "Other"] as const;
export const SUBSCRIPTION_CATEGORIES = [
  "Entertainment",
  "Music",
  "Software",
  "Cloud storage",
  "News",
  "Fitness",
  "Other",
] as const;
export const REMINDER_CATEGORIES = [
  "Personal",
  "Work",
  "Bills",
  "Health",
  "Documents",
  "Other",
] as const;

export interface Doc {
  id: string;
  name: string;
  category: string;
  description: string;
  fileName: string;
  fileType: string;
  size: number;
  hasFile: boolean;
  createdAt: string;
}
export interface Warranty {
  id: string;
  product: string;
  brand: string;
  purchaseDate: string;
  expiryDate: string;
  price: number;
  notes: string;
  receiptName: string | null;
}
export interface Transaction {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  date: string;
  note: string;
}
export interface Subscription {
  id: string;
  name: string;
  category: string;
  price: number;
  cycle: Cycle;
  renewalDate: string;
  active: boolean;
}
export interface Reminder {
  id: string;
  title: string;
  notes: string;
  dueAt: string;
  category: string;
  completed: boolean;
}
export type ActivityKind =
  | "document"
  | "warranty"
  | "expense"
  | "subscription"
  | "reminder"
  | "account";
export interface Activity {
  id: string;
  kind: ActivityKind;
  text: string;
  at: string;
}
export interface Settings {
  currency: string;
  warnDays: number;
}
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  at: string;
}
export interface Chat {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}
export interface Account {
  id: string;
  name: string;
  email: string;
  passHash: string;
}

type Listener = () => void;

export interface Store<T> {
  get: () => T;
  set: (next: T | ((previous: T) => T)) => boolean;
  subscribe: (listener: Listener) => () => void;
  serverSnapshot: () => T;
  forget: () => void;
}

const scoped: Store<unknown>[] = [];
let currentUser: () => string | null = () => null;

function createStore<T>(name: string, fallback: T, perUser: boolean): Store<T> {
  let cache: { value: T } | undefined;
  const listeners = new Set<Listener>();
  const key = () => (perUser ? `lg.${currentUser() ?? "guest"}.${name}` : `lg.${name}`);
  const notify = () => listeners.forEach((listener) => listener());
  const get = (): T => {
    if (cache) return cache.value;
    if (typeof window === "undefined") return fallback;
    let value = fallback;
    try {
      const raw = window.localStorage.getItem(key());
      if (raw !== null) value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
    cache = { value };
    return value;
  };
  const store: Store<T> = {
    get,
    set(next) {
      const value = typeof next === "function" ? (next as (previous: T) => T)(get()) : next;
      try {
        window.localStorage.setItem(key(), JSON.stringify(value));
      } catch {
        toast.error("Couldn't save — this browser's storage is full. Remove some items and retry.");
        return false;
      }
      cache = { value };
      notify();
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    serverSnapshot: () => fallback,
    forget() {
      cache = undefined;
      notify();
    },
  };
  if (perUser) scoped.push(store as Store<unknown>);
  return store;
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.serverSnapshot);
}

const NO_ACCOUNTS: Account[] = [];
export const accounts = createStore<Account[]>("accounts", NO_ACCOUNTS, false);
export const session = createStore<string | null>("session", null, false);
currentUser = () => session.get();

export const DEFAULT_SETTINGS: Settings = { currency: "USD", warnDays: 30 };

export const docs = createStore<Doc[]>("docs", [], true);
export const warranties = createStore<Warranty[]>("warranties", [], true);
export const transactions = createStore<Transaction[]>("transactions", [], true);
export const budgets = createStore<Record<string, number>>("budgets", {}, true);
export const subscriptions = createStore<Subscription[]>("subscriptions", [], true);
export const reminders = createStore<Reminder[]>("reminders", [], true);
export const activities = createStore<Activity[]>("activities", [], true);
export const chats = createStore<Chat[]>("chats", [], true);
export const settings = createStore<Settings>("settings", DEFAULT_SETTINGS, true);

export const uid = () => crypto.randomUUID();

export function logActivity(kind: ActivityKind, text: string) {
  activities.set((list) =>
    [{ id: uid(), kind, text, at: new Date().toISOString() }, ...list].slice(0, 40),
  );
}

export function useMoney() {
  const { currency } = useStore(settings);
  return useCallback((amount: number) => formatMoney(amount, currency), [currency]);
}

export function fileKey(kind: "doc" | "receipt", id: string) {
  return `${session.get() ?? "guest"}:${kind}:${id}`;
}

// ---------- Accounts (demo: stored on this device only) ----------

async function hashPassword(email: string, password: string) {
  const bytes = new TextEncoder().encode(`${email.trim().toLowerCase()}::${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function setSession(id: string | null) {
  session.set(id);
  scoped.forEach((store) => store.forget());
}

export type AuthResult = { ok: true } | { ok: false; error: string };

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  if (accounts.get().some((a) => a.email === email)) {
    return { ok: false, error: "An account with this email already exists. Try logging in." };
  }
  const account: Account = {
    id: uid(),
    name: input.name.trim(),
    email,
    passHash: await hashPassword(email, input.password),
  };
  if (!accounts.set((list) => [...list, account])) {
    return { ok: false, error: "Couldn't create the account on this device." };
  }
  setSession(account.id);
  seedSampleData();
  logActivity("account", "Created your LIFEGUARD AI account");
  return { ok: true };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const clean = email.trim().toLowerCase();
  const account = accounts.get().find((a) => a.email === clean);
  if (!account || account.passHash !== (await hashPassword(clean, password))) {
    return { ok: false, error: "That email and password don't match an account on this device." };
  }
  setSession(account.id);
  return { ok: true };
}

export function signOut() {
  setSession(null);
}

export function useAccount(): Account | null {
  const id = useStore(session);
  const list = useStore(accounts);
  return list.find((a) => a.id === id) ?? null;
}

export function updateAccount(patch: { name: string; email: string }): AuthResult {
  const id = session.get();
  const email = patch.email.trim().toLowerCase();
  if (accounts.get().some((a) => a.email === email && a.id !== id)) {
    return { ok: false, error: "Another account on this device already uses that email." };
  }
  accounts.set((list) => list.map((a) => (a.id === id ? { ...a, name: patch.name.trim() } : a)));
  return { ok: true };
}

export async function changeCredentials(input: {
  currentPassword: string;
  email: string;
  newPassword: string;
}): Promise<AuthResult> {
  const id = session.get();
  const account = accounts.get().find((a) => a.id === id);
  if (!account) return { ok: false, error: "You're not signed in." };
  if (account.passHash !== (await hashPassword(account.email, input.currentPassword))) {
    return { ok: false, error: "Your current password isn't right." };
  }
  const email = input.email.trim().toLowerCase();
  if (accounts.get().some((a) => a.email === email && a.id !== id)) {
    return { ok: false, error: "Another account on this device already uses that email." };
  }
  const passHash = await hashPassword(email, input.newPassword);
  accounts.set((list) => list.map((a) => (a.id === id ? { ...a, email, passHash } : a)));
  return { ok: true };
}

// ---------- Data management ----------

export async function clearAllData() {
  const user = session.get() ?? "guest";
  [docs, warranties, transactions, subscriptions, reminders, activities, chats].forEach((s) =>
    (s as Store<unknown[]>).set([]),
  );
  budgets.set({});
  try {
    await clearFiles(`${user}:`);
  } catch {
    // Nothing stored yet.
  }
}

export function exportAllData() {
  return {
    exportedAt: new Date().toISOString(),
    documents: docs.get(),
    warranties: warranties.get(),
    transactions: transactions.get(),
    budgets: budgets.get(),
    subscriptions: subscriptions.get(),
    reminders: reminders.get(),
    settings: settings.get(),
  };
}

const day = (date: Date) => format(date, "yyyy-MM-dd");

export function seedSampleData() {
  const now = new Date();
  const ago = (days: number) => day(subDays(now, days));
  const ahead = (days: number) => day(addDays(now, days));
  const at = (days: number, time: string) => `${day(addDays(now, days))}T${time}`;

  docs.set(
    (
      [
        ["Passport scan", "Personal Documents", "Passport photo page. Valid for another six years.", "passport.pdf", "application/pdf", 1_240_000, 210],
        ["University degree certificate", "Education", "Bachelor's degree certificate and final transcript.", "degree-certificate.pdf", "application/pdf", 2_860_000, 160],
        ["Business registration", "Business", "Company registration certificate and tax number letter.", "business-registration.pdf", "application/pdf", 940_000, 95],
        ["Annual tax return", "Financial", "Filed income tax return with the acknowledgement slip.", "tax-return.pdf", "application/pdf", 1_610_000, 48],
        ["Apartment lease agreement", "Property", "Signed two-year lease. Rent review clause on page 4.", "lease-agreement.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 380_000, 30],
        ["Car insurance policy", "Other", "", "car-insurance.pdf", "application/pdf", 720_000, 6],
      ] as const
    ).map(([name, category, description, fileName, fileType, size, daysAgo]) => ({
      id: uid(),
      name,
      category,
      description,
      fileName,
      fileType,
      size,
      hasFile: false,
      createdAt: subDays(now, daysAgo).toISOString(),
    })),
  );

  warranties.set(
    (
      [
        ["MacBook Pro 14\"", "Apple", 310, 420, 1999, "AppleCare covers accidental damage."],
        ["Bravia 55\" TV", "Sony", 715, 15, 899, "Extended warranty bought with the TV."],
        ["Galaxy S24", "Samsung", 380, -15, 799, ""],
        ["Front-load washing machine", "Bosch", 200, 895, 649, "Motor is covered for 10 years."],
        ["Robot vacuum", "Roborock", 340, 25, 429, ""],
      ] as const
    ).map(([product, brand, boughtAgo, expiresIn, price, notes]) => ({
      id: uid(),
      product,
      brand,
      purchaseDate: ago(boughtAgo),
      expiryDate: ahead(expiresIn),
      price,
      notes,
      receiptName: null,
    })),
  );

  const tx: Transaction[] = [];
  const add = (type: Transaction["type"], amount: number, category: string, date: Date, note: string) => {
    if (date.getTime() <= now.getTime()) tx.push({ id: uid(), type, amount, category, date: day(date), note });
  };
  for (let m = 5; m >= 0; m--) {
    const base = subMonths(now, m);
    const on = (d: number) => new Date(base.getFullYear(), base.getMonth(), d);
    const wobble = (5 - m) * 7;
    add("income", 4200, "Salary", on(1), "Monthly salary");
    if (m % 2 === 0) add("income", 650 + wobble * 5, "Freelance", on(12), "Design project");
    add("expense", 1350, "Housing", on(2), "Rent");
    add("expense", 138 + wobble, "Utilities", on(5), "Electricity and internet");
    add("expense", 212 + wobble, "Food", on(6), "Groceries");
    add("expense", 185 - wobble / 2, "Food", on(17), "Groceries");
    add("expense", 74 + wobble, "Food", on(22), "Dinner out");
    add("expense", 96, "Transport", on(9), "Fuel");
    add("expense", 60 + wobble * 2, "Shopping", on(14), "Clothes");
    add("expense", 45, "Health", on(19), "Pharmacy");
    add("expense", 38 + wobble, "Entertainment", on(24), "Cinema and games");
  }
  transactions.set(tx.reverse());
  budgets.set({ Housing: 1400, Food: 480, Transport: 150, Utilities: 180, Shopping: 120, Entertainment: 80 });

  subscriptions.set(
    (
      [
        ["Netflix", "Entertainment", 15.49, "monthly", 4],
        ["Spotify", "Music", 11.99, "monthly", 11],
        ["iCloud+ 200 GB", "Cloud storage", 2.99, "monthly", 19],
        ["Adobe Creative Cloud", "Software", 59.99, "monthly", 2],
        ["Amazon Prime", "Entertainment", 139, "yearly", 64],
        ["Gym membership", "Fitness", 35, "monthly", 26],
      ] as const
    ).map(([name, category, price, cycle, renewsIn]) => ({
      id: uid(),
      name,
      category,
      price,
      cycle,
      renewalDate: ahead(renewsIn),
      active: true,
    })),
  );

  reminders.set(
    (
      [
        ["Pay electricity bill", "Due before the late fee applies.", at(1, "10:00"), "Bills", false],
        ["Renew car insurance", "Compare two quotes first.", at(5, "09:00"), "Documents", false],
        ["Dentist appointment", "", at(9, "16:30"), "Health", false],
        ["Send quarterly report", "Share with the finance team.", at(-2, "12:00"), "Work", false],
        ["Back up phone photos", "", at(-6, "20:00"), "Personal", true],
      ] as const
    ).map(([title, notes, dueAt, category, completed]) => ({
      id: uid(),
      title,
      notes,
      dueAt,
      category,
      completed,
    })),
  );

  activities.set(
    (
      [
        ["document", "Added document “Car insurance policy”", 6 * 24],
        ["expense", "Recorded expense: Groceries", 3 * 24],
        ["reminder", "Completed reminder “Back up phone photos”", 2 * 24],
        ["subscription", "Added subscription Adobe Creative Cloud", 30],
        ["warranty", "Added warranty for Robot vacuum", 20],
      ] as const
    )
      .map(([kind, text, hoursAgo]) => ({
        id: uid(),
        kind,
        text,
        at: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
      }))
      .reverse(),
  );
  chats.set([]);
}
