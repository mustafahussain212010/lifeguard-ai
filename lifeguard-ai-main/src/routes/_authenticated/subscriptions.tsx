import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, CreditCard, Pause, Pencil, Play, Plus, Repeat, Trash2, Wallet } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog, EmptyState, Field, PageHeader, Pill, SelectField, StatCard } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SUBSCRIPTION_CATEGORIES, logActivity, subscriptions, uid, useMoney, useStore, type Subscription } from "@/lib/data";
import { fmtDate, newSearch, pageHead, todayStr } from "@/lib/format";
import { daysUntil, dueLabel, monthlyCost, nextRenewal, type Cycle } from "@/lib/logic";

export const Route = createFileRoute("/_authenticated/subscriptions")({
  validateSearch: newSearch,
  head: () => pageHead("Subscription Manager", "Track recurring payments, renewal dates and what your subscriptions cost."),
  component: Subscriptions,
});

function SubscriptionDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Subscription | null;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(SUBSCRIPTION_CATEGORIES[0]);
  const [price, setPrice] = useState("");
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [renewalDate, setRenewalDate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setCategory(editing?.category ?? SUBSCRIPTION_CATEGORIES[0]);
    setPrice(editing ? String(editing.price) : "");
    setCycle(editing?.cycle ?? "monthly");
    setRenewalDate(editing ? nextRenewal(editing.renewalDate, editing.cycle) : todayStr());
    setErrors({});
  }, [open, editing]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const value = Number(price);
    if (!name.trim()) next["name"] = "Enter the subscription name.";
    if (!price || Number.isNaN(value) || value <= 0) next["price"] = "Enter a cost greater than zero.";
    if (!renewalDate) next["renewalDate"] = "Choose the next renewal date.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const item: Subscription = {
      id: editing?.id ?? uid(),
      name: name.trim(),
      category,
      price: Math.round(value * 100) / 100,
      cycle,
      renewalDate,
      active: editing?.active ?? true,
    };
    const saved = subscriptions.set((list) =>
      editing ? list.map((s) => (s.id === item.id ? item : s)) : [item, ...list],
    );
    if (!saved) return;
    logActivity("subscription", `${editing ? "Updated" : "Added"} subscription ${item.name}`);
    toast.success(editing ? "Subscription updated" : "Subscription added");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit subscription" : "Add subscription"}</DialogTitle>
          <DialogDescription>Netflix, software, a gym — anything that charges you on repeat.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Name" htmlFor="s-name" error={errors["name"]}>
            <Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cost" htmlFor="s-price" error={errors["price"]}>
              <Input id="s-price" type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <SelectField
              id="s-cycle"
              label="Billed"
              value={cycle}
              onChange={(v) => setCycle(v === "yearly" ? "yearly" : "monthly")}
              options={[
                { value: "monthly", label: "Monthly" },
                { value: "yearly", label: "Yearly" },
              ]}
            />
            <SelectField id="s-category" label="Category" value={category} onChange={setCategory} options={SUBSCRIPTION_CATEGORIES} />
            <Field label="Next renewal" htmlFor="s-renewal" error={errors["renewalDate"]}>
              <Input id="s-renewal" type="date" value={renewalDate} onChange={(e) => setRenewalDate(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? "Save changes" : "Add subscription"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Subscriptions() {
  const search = Route.useSearch();
  const list = useStore(subscriptions);
  const money = useMoney();
  const [dialogOpen, setDialogOpen] = useState(search.new === true);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [deleting, setDeleting] = useState<Subscription | null>(null);

  const now = new Date();
  const rows = list
    .map((s) => {
      const next = nextRenewal(s.renewalDate, s.cycle, now);
      return { s, next, days: daysUntil(next, now) };
    })
    .sort((a, b) => Number(b.s.active) - Number(a.s.active) || a.days - b.days);
  const active = rows.filter((r) => r.s.active);
  const monthly = active.reduce((sum, r) => sum + monthlyCost(r.s.price, r.s.cycle), 0);
  const soon = active.filter((r) => r.days <= 30);
  const nextUp = active[0];

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <>
      <PageHeader title="Subscription Manager" description="Every recurring payment and when it charges next.">
        <Button onClick={openNew}>
          <Plus /> Add subscription
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Wallet} label="Per month" value={money(Math.round(monthly * 100) / 100)} />
        <StatCard icon={Repeat} label="Per year" value={money(Math.round(monthly * 12))} tone="brand" />
        <StatCard icon={CreditCard} label="Active" value={String(active.length)} tone="success" />
        <StatCard
          icon={CalendarClock}
          label="Next payment"
          value={nextUp ? dueLabel(nextUp.days) : "—"}
          {...(nextUp ? { hint: `${nextUp.s.name} · ${money(nextUp.s.price)}` } : {})}
          tone="warning"
        />
      </div>

      {list.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={CreditCard}
            title="No subscriptions yet"
            description="Add the services you pay for to see their true monthly cost."
            action={
              <Button onClick={openNew}>
                <Plus /> Add subscription
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <section>
            <h2 className="mb-3 text-lg font-semibold">All subscriptions</h2>
            <ul className="glass divide-y divide-border rounded-xl">
              {rows.map(({ s, next, days }) => (
                <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={`truncate text-sm font-semibold ${s.active ? "" : "text-muted-foreground line-through"}`}>{s.name}</p>
                      {s.active ? null : <Pill tone="muted">Paused</Pill>}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.category} · {s.active ? `renews ${fmtDate(next)} (${dueLabel(days)})` : "not counted in totals"}
                    </p>
                  </div>
                  <p className="text-right text-sm font-semibold tabular-nums">
                    {money(s.price)}
                    <span className="block text-xs font-normal text-muted-foreground">{s.cycle === "monthly" ? "per month" : "per year"}</span>
                  </p>
                  <div className="col-span-2 flex justify-end gap-1 sm:col-span-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      aria-label={`${s.active ? "Pause" : "Resume"} ${s.name}`}
                      onClick={() => {
                        subscriptions.set((all) => all.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)));
                        toast.success(s.active ? `${s.name} paused` : `${s.name} resumed`);
                      }}
                    >
                      {s.active ? <Pause /> : <Play />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      aria-label={`Edit ${s.name}`}
                      onClick={() => {
                        setEditing(s);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Payments in the next 30 days</h2>
            <div className="glass rounded-xl p-4">
              {soon.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No payments due in the next 30 days.</p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {soon.map(({ s, next, days }) => (
                      <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{s.name}</p>
                          <p className="text-xs text-muted-foreground">{fmtDate(next)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums">{money(s.price)}</p>
                          <Pill tone={days <= 7 ? "warning" : "muted"}>{dueLabel(days)}</Pill>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 flex justify-between border-t border-border pt-3 text-sm">
                    <span className="text-muted-foreground">Total due</span>
                    <span className="font-semibold tabular-nums">{money(Math.round(soon.reduce((sum, r) => sum + r.s.price, 0) * 100) / 100)}</span>
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      <SubscriptionDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this subscription?"
        description={`“${deleting?.name ?? ""}” will stop being tracked.`}
        onConfirm={() => {
          if (deleting) {
            subscriptions.set((all) => all.filter((s) => s.id !== deleting.id));
            logActivity("subscription", `Deleted subscription ${deleting.name}`);
            toast.success("Subscription deleted");
          }
          setDeleting(null);
        }}
      />
    </>
  );
}
