import { createFileRoute } from "@tanstack/react-router";
import { Download, Paperclip, Pencil, ShieldAlert, ShieldCheck, ShieldPlus, ShieldX, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog, EmptyState, Field, PageHeader, Pill, StatCard, Tabs } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fileKey, logActivity, settings, uid, useMoney, useStore, warranties, type Warranty } from "@/lib/data";
import { deleteFile, downloadBlob, getFile, saveFile } from "@/lib/files";
import { fmtDate, newSearch, pageHead, todayStr } from "@/lib/format";
import { daysUntil, remainingLabel, warrantyStatus, type WarrantyStatus } from "@/lib/logic";

export const Route = createFileRoute("/_authenticated/warranties")({
  validateSearch: newSearch,
  head: () => pageHead("Warranty Tracker", "Track product warranties, receipts and expiry dates."),
  component: Warranties,
});

const STATUS = {
  active: { label: "Active", tone: "success" },
  expiring: { label: "Expiring soon", tone: "warning" },
  expired: { label: "Expired", tone: "danger" },
} as const;

function WarrantyDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Warranty | null;
}) {
  const [product, setProduct] = useState("");
  const [brand, setBrand] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setProduct(editing?.product ?? "");
    setBrand(editing?.brand ?? "");
    setPurchaseDate(editing?.purchaseDate ?? todayStr());
    setExpiryDate(editing?.expiryDate ?? "");
    setPrice(editing ? String(editing.price) : "");
    setNotes(editing?.notes ?? "");
    setReceipt(null);
    setErrors({});
  }, [open, editing]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!product.trim()) next["product"] = "Enter the product name.";
    if (!purchaseDate) next["purchaseDate"] = "Choose the purchase date.";
    if (!expiryDate) next["expiryDate"] = "Choose when the warranty ends.";
    else if (purchaseDate && expiryDate < purchaseDate) next["expiryDate"] = "The warranty can't end before the purchase date.";
    const amount = price === "" ? 0 : Number(price);
    if (Number.isNaN(amount) || amount < 0) next["price"] = "Enter a valid price.";
    if (receipt && receipt.size > 20 * 1024 * 1024) next["receipt"] = "This file is larger than 20 MB.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const id = editing?.id ?? uid();
    let receiptName = editing?.receiptName ?? null;
    if (receipt) {
      try {
        await saveFile(fileKey("receipt", id), receipt);
        receiptName = receipt.name;
      } catch {
        setErrors({ receipt: "The receipt couldn't be saved in your browser." });
        return;
      }
    }
    const item: Warranty = {
      id,
      product: product.trim(),
      brand: brand.trim(),
      purchaseDate,
      expiryDate,
      price: amount,
      notes: notes.trim(),
      receiptName,
    };
    const saved = warranties.set((list) =>
      editing ? list.map((w) => (w.id === id ? item : w)) : [item, ...list],
    );
    if (!saved) return;
    logActivity("warranty", `${editing ? "Updated" : "Added"} warranty for ${item.product}`);
    toast.success(editing ? "Warranty updated" : "Warranty added");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit warranty" : "Add product"}</DialogTitle>
          <DialogDescription>We'll count down to the day its warranty ends.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Product" htmlFor="w-product" error={errors["product"]}>
            <Input id="w-product" value={product} onChange={(e) => setProduct(e.target.value)} maxLength={80} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand (optional)" htmlFor="w-brand">
              <Input id="w-brand" value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={40} />
            </Field>
            <Field label="Price paid (optional)" htmlFor="w-price" error={errors["price"]}>
              <Input id="w-price" type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <Field label="Purchase date" htmlFor="w-purchase" error={errors["purchaseDate"]}>
              <Input id="w-purchase" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </Field>
            <Field label="Warranty ends" htmlFor="w-expiry" error={errors["expiryDate"]}>
              <Input id="w-expiry" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </Field>
          </div>
          <Field label={editing?.receiptName ? `Replace receipt (${editing.receiptName})` : "Receipt (optional)"} htmlFor="w-receipt" error={errors["receipt"]}>
            <input
              id="w-receipt"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium file:text-secondary-foreground"
            />
          </Field>
          <Field label="Notes (optional)" htmlFor="w-notes">
            <Textarea id="w-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? "Save changes" : "Add product"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Warranties() {
  const search = Route.useSearch();
  const list = useStore(warranties);
  const { warnDays } = useStore(settings);
  const money = useMoney();
  const [tab, setTab] = useState<"all" | WarrantyStatus>("all");
  const [dialogOpen, setDialogOpen] = useState(search.new === true);
  const [editing, setEditing] = useState<Warranty | null>(null);
  const [deleting, setDeleting] = useState<Warranty | null>(null);

  const now = new Date();
  const rows = list
    .map((w) => ({ w, status: warrantyStatus(w.expiryDate, now, warnDays), days: daysUntil(w.expiryDate, now) }))
    .sort((a, b) => a.days - b.days);
  const count = (s: WarrantyStatus) => rows.filter((r) => r.status === s).length;
  const visible = tab === "all" ? rows : rows.filter((r) => r.status === tab);

  async function openReceipt(w: Warranty) {
    try {
      const blob = await getFile(fileKey("receipt", w.id));
      if (!blob || !w.receiptName) throw new Error("missing");
      downloadBlob(blob, w.receiptName);
    } catch {
      toast.error("This receipt is no longer stored in your browser.");
    }
  }

  return (
    <>
      <PageHeader title="Warranty Tracker" description={`Products are flagged ${warnDays} days before their warranty ends.`}>
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <ShieldPlus /> Add product
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={ShieldCheck} label="Active" value={String(count("active"))} tone="success" />
        <StatCard icon={ShieldAlert} label="Expiring soon" value={String(count("expiring"))} tone="warning" />
        <StatCard icon={ShieldX} label="Expired" value={String(count("expired"))} tone="danger" />
      </div>

      <div className="my-5">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "all", label: "All", count: rows.length },
            { value: "active", label: "Active", count: count("active") },
            { value: "expiring", label: "Expiring soon", count: count("expiring") },
            { value: "expired", label: "Expired", count: count("expired") },
          ]}
        />
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No products yet"
          description="Add something you bought and we'll track how long its warranty lasts."
          action={
            <Button onClick={() => setDialogOpen(true)}>
              <ShieldPlus /> Add product
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="Nothing here" description="No products have this status right now." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(({ w, status, days }) => {
            const total = Math.max(1, daysUntil(w.expiryDate, new Date(`${w.purchaseDate}T00:00:00`)));
            const used = Math.min(100, Math.max(0, ((total - Math.max(days, 0)) / total) * 100));
            const meta = STATUS[status];
            return (
              <li key={w.id} className="glass rise rounded-xl p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-sans text-sm font-semibold tracking-normal">{w.product}</h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {[w.brand, w.price > 0 ? money(w.price) : ""].filter(Boolean).join(" · ") || "No brand"}
                    </p>
                  </div>
                  <Pill tone={meta.tone}>{meta.label}</Pill>
                </div>
                <p className="mt-4 font-display text-lg font-semibold">{remainingLabel(days)}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div
                    className={status === "active" ? "h-full bg-success" : status === "expiring" ? "h-full bg-warning" : "h-full bg-destructive"}
                    style={{ width: `${used}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Bought {fmtDate(w.purchaseDate)} · ends {fmtDate(w.expiryDate)}
                </p>
                {w.notes ? <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{w.notes}</p> : null}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  {w.receiptName ? (
                    <Button variant="ghost" size="sm" onClick={() => void openReceipt(w)}>
                      <Download /> Receipt
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Paperclip className="size-3.5" /> No receipt
                    </span>
                  )}
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      aria-label={`Edit ${w.product}`}
                      onClick={() => {
                        setEditing(w);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Delete ${w.product}`} onClick={() => setDeleting(w)}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <WarrantyDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this product?"
        description={`“${deleting?.product ?? ""}” and its receipt will be removed.`}
        onConfirm={() => {
          if (deleting) {
            warranties.set((all) => all.filter((w) => w.id !== deleting.id));
            logActivity("warranty", `Deleted warranty for ${deleting.product}`);
            if (deleting.receiptName) void deleteFile(fileKey("receipt", deleting.id)).catch(() => undefined);
            toast.success("Product deleted");
          }
          setDeleting(null);
        }}
      />
    </>
  );
}
