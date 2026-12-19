import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Eye, Lock, Sparkles, Target } from "lucide-react";

import { SiteFooter, SiteHeader } from "@/components/app/site";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/format";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About us",
      "Why LIFEGUARD AI exists: one calm place for the documents, money and deadlines that run your life and business.",
    ),
  component: About,
});

const VALUES = [
  { icon: Target, title: "Clarity first", text: "Every screen answers one question: what needs my attention, and when?" },
  { icon: Lock, title: "Your information is yours", text: "You can export everything you've saved, or erase it, at any time from Settings." },
  { icon: Sparkles, title: "AI that explains itself", text: "The assistant answers from what you've saved and shows the numbers behind each answer." },
  { icon: Eye, title: "Nothing hidden", text: "No decorative buttons. If you can see it, it works." },
];

function About() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <p className="text-sm font-semibold text-primary">About us</p>
        <h1 className="mt-3 text-4xl font-semibold text-balance sm:text-5xl">
          Life generates paperwork. We keep watch over it.
        </h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
          <p>
            Receipts in an inbox, a warranty card in a drawer, a subscription you forgot you were
            paying for, a renewal date you remembered a day late. The information that protects your
            money and your time is usually scattered across a dozen places.
          </p>
          <p>
            LIFEGUARD AI brings it together: a document vault, a warranty tracker, an expense and
            subscription manager and a reminder system — with an assistant on top that reads across
            all of it and tells you what matters today.
          </p>
        </div>

        <h2 className="mt-14 text-2xl font-semibold">What we stand for</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="glass rounded-xl p-5">
              <span className="grid size-10 place-items-center rounded-lg bg-primary/12 text-primary">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </article>
          ))}
        </div>

        <h2 className="mt-14 text-2xl font-semibold">Where we are today</h2>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          This is an early version. Your account and everything you add are kept in the browser
          you're using, and the assistant answers from that saved information. Online accounts that
          follow you across devices are the next step.
        </p>

        <div className="mt-12 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/signup">
              Create free account <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
