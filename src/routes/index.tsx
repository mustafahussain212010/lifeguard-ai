import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Bell,
  Bot,
  CreditCard,
  FileText,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/app/site";
import { Button } from "@/components/ui/button";

const DESCRIPTION =
  "LIFEGUARD AI keeps your documents, warranties, expenses, subscriptions and reminders in one place, with an AI assistant that watches over them.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LIFEGUARD AI — your personal control center" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "LIFEGUARD AI — your personal control center" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Bot, title: "AI Assistant", text: "Ask about your spending, documents or deadlines and get a clear answer from your own data." },
  { icon: FileText, title: "My Documents", text: "Upload PDFs, photos and Word files, sort them into categories and find them in seconds." },
  { icon: ShieldCheck, title: "Warranty Tracker", text: "See which products are covered, which expire soon and keep the receipt next to each one." },
  { icon: Wallet, title: "Expense Manager", text: "Record income and expenses, set monthly budgets and watch where the money goes." },
  { icon: CreditCard, title: "Subscription Manager", text: "Know what every service costs per month and per year, and when it renews next." },
  { icon: Bell, title: "Smart Reminders", text: "Set dates and times for anything, and see upcoming and overdue items at a glance." },
];

const STEPS = [
  { title: "Create your account", text: "Sign up in under a minute and land in a dashboard filled with sample data to explore." },
  { title: "Add what matters", text: "Upload documents, log purchases and subscriptions, and note the dates you can't miss." },
  { title: "Let the assistant watch", text: "LIFEGUARD AI flags expiring warranties, budget overruns and overdue tasks for you." },
];

function Preview() {
  const bars = [44, 62, 51, 78, 58, 70];
  return (
    <div className="glass rise relative rounded-2xl p-4 shadow-glow sm:p-5" aria-hidden="true">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Documents", "24"],
          ["Active warranties", "7"],
          ["This month", "$2,140"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-background/50 p-3">
            <p className="truncate text-[11px] text-muted-foreground">{label}</p>
            <p className="mt-1 font-display text-lg font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="rounded-xl border border-border bg-background/50 p-4">
          <p className="text-xs text-muted-foreground">Monthly expenses</p>
          <div className="mt-4 flex h-28 items-end gap-2">
            {bars.map((height, i) => (
              <div
                key={i}
                className={i === bars.length - 1 ? "flex-1 rounded-t-md bg-primary" : "flex-1 rounded-t-md bg-brand/50"}
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-background/50 p-4">
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" /> AI insights
          </p>
          <p className="flex gap-2 text-xs leading-relaxed">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-warning" />
            TV warranty ends in 15 days
          </p>
          <p className="flex gap-2 text-xs leading-relaxed">
            <TrendingDown className="mt-0.5 size-3.5 shrink-0 text-success" />
            Food spending is under budget
          </p>
          <p className="flex gap-2 text-xs leading-relaxed">
            <Bell className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Electricity bill due tomorrow
          </p>
        </div>
      </div>
    </div>
  );
}

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
            <div className="rise">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" /> Your personal control center
              </p>
              <h1 className="mt-5 text-4xl leading-[1.08] font-semibold text-balance sm:text-5xl lg:text-6xl">
                Everything important, <span className="text-primary">guarded</span> in one place.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                LIFEGUARD AI organizes your documents, warranties, expenses, subscriptions and
                reminders — and an AI assistant tells you what needs attention before it becomes a
                problem.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link to="/signup">
                    Create free account <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/login">Log in</Link>
                </Button>
              </div>
            </div>
            <Preview />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold sm:text-3xl">Six tools, one calm dashboard</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Each part works on its own. Together they give the assistant the full picture.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="glass rounded-xl p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40"
              >
                <span className="grid size-10 place-items-center rounded-lg bg-primary/12 text-primary">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card/30">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="text-2xl font-semibold sm:text-3xl">How it works</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="relative pl-14">
                  <span className="absolute top-0 left-0 grid size-10 place-items-center rounded-full border border-primary/40 font-display font-semibold text-primary">
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="glass rounded-2xl px-6 py-12 text-center shadow-glow sm:px-12">
            <h2 className="text-2xl font-semibold text-balance sm:text-3xl">
              Stop keeping it all in your head.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              Set up your control center now and see your documents, money and deadlines together.
            </p>
            <Button asChild size="lg" className="mt-7">
              <Link to="/signup">
                Get started <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
