import { Link, createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Bell, BellPlus, CalendarClock, CheckCircle2, CreditCard, Pencil, ShieldAlert, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog, EmptyState, Field, PageHeader, Pill, SelectField, StatCard, Tabs } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { REMINDER_CATEGORIES, logActivity, reminders, settings, subscriptions, uid, useStore, warranties, type Reminder } from "@/lib/data";
import { fmtDate, fmtDateTime, newSearch, pageHead } from "@/lib/format";
import { daysUntil, dueLabel, nextRenewal, reminderState, remainingLabel, warrantyStatus, type ReminderState } from "@/lib/logic";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reminders")({
  validateSearch: newSearch,
  head: () => pageHead("Smart Reminders", "Create reminders with dates and times, and see what's upcoming or overdue."),
  component: Reminders,
});

function ReminderDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Reminder | null;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [category, setCategory] = useState<string>(REMINDER_CATEGORIES[0]);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const tomorrow = new Date(Date.now() + 86_400_000);
    setTitle(editing?.title ?? "");
    setDate(editing?.dueAt.slice(0, 10) ?? format(tomorrow, "yyyy-MM-dd"));
    setTime(editing?.dueAt.slice(11, 16) ?? "09:00");
    setCategory(editing?.category ?? REMINDER_CATEGORIES[0]);
    setNotes(editing?.notes ?? "");
    setErrors({});
  }, [open, editing]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next["title"] = "Say what to be reminded about.";
    if (!date) next["date"] = "Choose a date.";
    if (!time) next["time"] = "Choose a time.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const item: Reminder = {
      id: editing?.id ?? uid(),
      title: title.trim(),
      notes: notes.trim(),
      dueAt: `${date}T${time}`,
      category,
      completed: editing?.completed ?? false,
    };
    const saved = reminders.set((list) =>
      editing ? list.map((r) => (r.id === item.id ? item : r)) : [item, ...list],
    );
    if (!saved) return;
    logActivity("reminder", `${editing ? "Updated" : "Created"} reminder “${item.title}”`);
    toast.success(editing ? "Reminder updated" : "Reminder created");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit reminder" : "New reminder"}</DialogTitle>
          <DialogDescription>It appears here and on your dashboard until you complete it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Title" htmlFor="r-title" error={errors["title"]}>
            <Input id="r-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" htmlFor="r-date" error={errors["date"]}>
              <Input id="r-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Time" htmlFor="r-time" error={errors["time"]}>
              <Input id="r-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <SelectField id="r-category" label="Category" value={category} onChange={setCategory} options={REMINDER_CATEGORIES} />
          <Field label="Notes (optional)" htmlFor="r-notes">
            <Textarea id="r-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? "Save changes" : "Create reminder"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Reminders() {
  const search = Route.useSearch();
  const list = useStore(reminders);
  const warrantyList = useStore(warranties);
  const subscriptionList = useStore(subscriptions);
  const { warnDays } = useStore(settings);
  const [tab, setTab] = useState<ReminderState>("upcoming");
  const [dialogOpen, setDialogOpen] = useState(search.new === true);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [deleting, setDeleting] = useState<Reminder | null>(null);

  const now = new Date();
  const rows = list.map((r) => ({ r, state: reminderState(r, now) }));
  const count = (s: ReminderState) => rows.filter((x) => x.state === s).length;
  const visible = rows
    .filter((x) => x.state === tab)
    .sort((a, b) => (tab === "upcoming" ? a.r.dueAt.localeCompare(b.r.dueAt) : b.r.dueAt.localeCompare(a.r.dueAt)));

  const alerts = [
    ...warrantyList
      .filter((w) => warrantyStatus(w.expiryDate, now, warnDays) === "expiring")
      .map((w) => ({
        id: `w-${w.id}`,
        icon: ShieldAlert,
        title: `${w.product} warranty`,
        text: `${remainingLabel(daysUntil(w.expiryDate, now))} · ends ${fmtDate(w.expiryDate)}`,
        days: daysUntil(w.expiryDate, now),
        to: "/warranties" as const,
      })),
    ...subscriptionList
      .filter((s) => s.active)
      .map((s) => ({ s, next: nextRenewal(s.renewalDate, s.cycle, now) }))
      .filter(({ next }) => daysUntil(next, now) <= 7)
      .map(({ s, next }) => ({
        id: `s-${s.id}`,
        icon: CreditCard,
        title: `${s.name} payment`,
        text: `Renews ${dueLabel(daysUntil(next, now))} · ${fmtDate(next)}`,
        days: daysUntil(next, now),
        to: "/subscriptions" as const,
      })),
  ].sort((a, b) => a.days - b.days);

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  function toggle(r: Reminder) {
    reminders.set((all) => all.map((x) => (x.id === r.id ? { ...x, completed: !x.completed } : x)));
    if (!r.completed) {
      logActivity("reminder", `Completed reminder “${r.title}”`);
      toast.success("Marked as completed");
    }
  }

  const empty: Record<ReminderState, string> = {
    upcoming: "Nothing scheduled ahead. Create a reminder for your next deadline.",
    overdue: "Nothing is overdue. Nicely done.",
    completed: "Completed reminders will collect here.",
  };

  return (
    <>
      <PageHeader title="Smart Reminders" description="Deadlines, bills and tasks — with automatic alerts for warranties and payments.">
        <Button onClick={openNew}>
          <BellPlus /> New reminder
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={CalendarClock} label="Upcoming" value={String(count("upcoming"))} />
        <StatCard icon={Bell} label="Overdue" value={String(count("overdue"))} tone="danger" />
        <StatCard icon={CheckCircle2} label="Completed" value={String(count("completed"))} tone="success" />
      </div>

      {alerts.length > 0 ? (
        <section className="mt-5">
          <h2 className="mb-3 text-lg font-semibold">Automatic alerts</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {alerts.map(({ id, icon: Icon, title, text, to }) => (
              <li key={id}>
                <Link to={to} className="glass flex items-start gap-3 rounded-xl p-4 transition-colors hover:border-warning/50">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-warning/12 text-warning">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{title}</span>
                    <span className="block text-xs text-muted-foreground">{text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="my-5">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "upcoming", label: "Upcoming", count: count("upcoming") },
            { value: "overdue", label: "Overdue", count: count("overdue") },
            { value: "completed", label: "Completed", count: count("completed") },
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={`No ${tab} reminders`}
          description={empty[tab]}
          {...(tab === "upcoming"
            ? {
                action: (
                  <Button onClick={openNew}>
                    <BellPlus /> New reminder
                  </Button>
                ),
              }
            : {})}
        />
      ) : (
        <ul className="glass divide-y divide-border rounded-xl">
          {visible.map(({ r, state }) => (
            <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3.5">
              <Checkbox
                checked={r.completed}
                onCheckedChange={() => toggle(r)}
                aria-label={`${r.completed ? "Reopen" : "Complete"} ${r.title}`}
                className="mt-0.5"
              />
              <div className="min-w-0">
                <p className={cn("truncate text-sm font-semibold", r.completed && "text-muted-foreground line-through")}>{r.title}</p>
                <p className="text-xs text-muted-foreground">{fmtDateTime(r.dueAt)}</p>
                {r.notes ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.notes}</p> : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Pill tone="muted">{r.category}</Pill>
                  {state === "overdue" ? <Pill tone="danger">Overdue</Pill> : null}
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-muted-foreground"
                  aria-label={`Edit ${r.title}`}
                  onClick={() => {
                    setEditing(r);
                    setDialogOpen(true);
                  }}
                >
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReminderDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this reminder?"
        description={`“${deleting?.title ?? ""}” will be removed.`}
        onConfirm={() => {
          if (deleting) {
            reminders.set((all) => all.filter((r) => r.id !== deleting.id));
            toast.success("Reminder deleted");
          }
          setDeleting(null);
        }}
      />
    </>
  );
}
