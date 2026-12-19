import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Database, Download, KeyRound, Loader2, LogOut, RotateCcw, SlidersHorizontal, Trash2, UserRound } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { ConfirmDialog, Field, PageHeader, SelectField } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  changeCredentials,
  clearAllData,
  exportAllData,
  seedSampleData,
  settings,
  signOut,
  updateAccount,
  useAccount,
  useStore,
} from "@/lib/data";
import { downloadBlob } from "@/lib/files";
import { CURRENCIES, pageHead } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => pageHead("Profile & Settings", "Manage your profile, preferences and saved data."),
  component: SettingsPage,
});

function Section({ icon: Icon, title, description, children }: { icon: typeof UserRound; title: string; description: string; children: ReactNode }) {
  return (
    <section className="glass rounded-xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const WARN_OPTIONS = [7, 14, 30, 60, 90].map((d) => ({ value: String(d), label: `${d} days before` }));

function SettingsPage() {
  const account = useAccount();
  const prefs = useStore(settings);
  const navigate = useNavigate();
  const [name, setName] = useState(account?.name ?? "");
  const [nameError, setNameError] = useState("");
  const [email, setEmail] = useState(account?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [credErrors, setCredErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"clear" | "sample" | null>(null);

  function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) {
      setNameError("Enter your name.");
      return;
    }
    setNameError("");
    const result = updateAccount({ name, email: account?.email ?? "" });
    if (result.ok) toast.success("Profile updated");
    else setNameError(result.error);
  }

  async function saveCredentials(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next["email"] = "Enter a valid email address.";
    if (!currentPassword) next["current"] = "Enter your current password.";
    if (newPassword.length < 8) next["new"] = "Use at least 8 characters.";
    setCredErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    const result = await changeCredentials({ currentPassword, email, newPassword });
    setBusy(false);
    if (!result.ok) {
      setCredErrors({ form: result.error });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    toast.success("Sign-in details updated");
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(exportAllData(), null, 2)], { type: "application/json" });
    downloadBlob(blob, "lifeguard-ai-export.json");
    toast.success("Your data was downloaded");
  }

  return (
    <>
      <PageHeader title="Profile & Settings" description="Your account, preferences and saved data.">
        <Button
          variant="outline"
          onClick={() => {
            signOut();
            void navigate({ to: "/login" });
          }}
        >
          <LogOut /> Log out
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={UserRound} title="Profile" description="The name shown across your workspace.">
          <form onSubmit={saveProfile} noValidate className="space-y-4">
            <Field label="Full name" htmlFor="p-name" error={nameError || undefined}>
              <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            </Field>
            <Button type="submit">Save profile</Button>
          </form>
        </Section>

        <Section icon={SlidersHorizontal} title="Preferences" description="Changes apply straight away.">
          <div className="space-y-4">
            <SelectField
              id="p-currency"
              label="Currency"
              value={prefs.currency}
              onChange={(currency) => {
                settings.set((s) => ({ ...s, currency }));
                toast.success(`Amounts now show in ${currency}`);
              }}
              options={CURRENCIES}
            />
            <SelectField
              id="p-warn"
              label="Warn me about expiring warranties"
              value={String(prefs.warnDays)}
              onChange={(value) => {
                settings.set((s) => ({ ...s, warnDays: Number(value) }));
                toast.success("Warranty warning updated");
              }}
              options={WARN_OPTIONS}
            />
          </div>
        </Section>

        <Section icon={KeyRound} title="Sign-in details" description="Change your email or password.">
          <form onSubmit={saveCredentials} noValidate className="space-y-4">
            <Field label="Email" htmlFor="p-email" error={credErrors["email"]}>
              <Input id="p-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Current password" htmlFor="p-current" error={credErrors["current"]}>
                <Input id="p-current" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </Field>
              <Field label="New password" htmlFor="p-new" error={credErrors["new"]}>
                <Input id="p-new" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </Field>
            </div>
            {credErrors["form"] ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {credErrors["form"]}
              </p>
            ) : null}
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null} Update sign-in details
            </Button>
          </form>
        </Section>

        <Section icon={Database} title="Your data" description="In this preview version, everything is saved in this browser only.">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportData}>
              <Download /> Download my data
            </Button>
            <Button variant="outline" onClick={() => setConfirm("sample")}>
              <RotateCcw /> Restore sample data
            </Button>
            <Button variant="outline" className="text-destructive" onClick={() => setConfirm("clear")}>
              <Trash2 /> Erase all data
            </Button>
          </div>
        </Section>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === "sample" ? "Restore sample data?" : "Erase all data?"}
        description={
          confirm === "sample"
            ? "Everything you've added will be replaced with the example documents, expenses and reminders."
            : "All documents, files, warranties, transactions, subscriptions, reminders and chats will be removed. Your account stays."
        }
        confirmLabel={confirm === "sample" ? "Restore" : "Erase"}
        onConfirm={() => {
          const action = confirm;
          setConfirm(null);
          void clearAllData().then(() => {
            if (action === "sample") {
              seedSampleData();
              toast.success("Sample data restored");
            } else {
              toast.success("All data erased");
            }
          });
        }}
      />
    </>
  );
}
