import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Bot,
  CreditCard,
  FileText,
  Info,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Logo, useHydrated } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signOut, useAccount } from "@/lib/data";

export const Route = createFileRoute("/_authenticated")({
  component: AppLayout,
});

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/assistant", label: "AI Assistant", icon: Bot },
  { to: "/documents", label: "My Documents", icon: FileText },
  { to: "/warranties", label: "Warranty Tracker", icon: ShieldCheck },
  { to: "/expenses", label: "Expense Manager", icon: Wallet },
  { to: "/subscriptions", label: "Subscriptions", icon: CreditCard },
  { to: "/reminders", label: "Smart Reminders", icon: Bell },
  { to: "/settings", label: "Profile & Settings", icon: Settings },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <Link to="/dashboard" {...(onNavigate ? { onClick: onNavigate } : {})}>
          <Logo />
        </Link>
      </div>
      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            {...(onNavigate ? { onClick: onNavigate } : {})}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            activeProps={{ className: "bg-primary/12 !text-primary" }}
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="space-y-1 border-t border-border p-3">
        <Link
          to="/about"
          {...(onNavigate ? { onClick: onNavigate } : {})}
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <Info className="size-4 shrink-0" />
          About us
        </Link>
        <button
          type="button"
          onClick={() => {
            signOut();
            void navigate({ to: "/login" });
          }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <LogOut className="size-4 shrink-0" />
          Log out
        </button>
      </div>
    </div>
  );
}

function AppLayout() {
  const hydrated = useHydrated();
  const account = useAccount();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !account) void navigate({ to: "/login", replace: true });
  }, [hydrated, account, navigate]);

  if (!hydrated || !account) {
    return (
      <div className="grid min-h-screen place-items-center bg-background" role="status">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  const initials = account.name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar lg:block">
        <NavLinks />
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/75 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 bg-sidebar p-0">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <SheetDescription className="sr-only">Go to another section</SheetDescription>
                <NavLinks onNavigate={() => setMenuOpen(false)} />
              </SheetContent>
            </Sheet>
            <p className="truncate text-sm text-muted-foreground">
              Welcome back, <span className="font-semibold text-foreground">{account.name}</span>
            </p>
          </div>
          <Link
            to="/settings"
            aria-label="Profile and settings"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary transition-colors hover:bg-primary/25"
          >
            {initials}
          </Link>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
