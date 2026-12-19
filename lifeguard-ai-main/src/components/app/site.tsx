import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAccount } from "@/lib/data";

import { Logo, useHydrated } from "./ui";

export function SiteHeader() {
  const hydrated = useHydrated();
  const account = useAccount();
  const signedIn = hydrated && account !== null;
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="LIFEGUARD AI home">
          <Logo className="text-sm sm:text-base" />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/about">About us</Link>
          </Button>
          {signedIn ? (
            <Button asChild size="sm">
              <Link to="/dashboard">
                Open dashboard <ArrowRight />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/signup">Get started</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Logo className="text-sm text-foreground" />
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <Link to="/" className="transition-colors hover:text-foreground">
            Home
          </Link>
          <Link to="/about" className="transition-colors hover:text-foreground">
            About us
          </Link>
          <Link to="/login" className="transition-colors hover:text-foreground">
            Log in
          </Link>
          <Link to="/signup" className="transition-colors hover:text-foreground">
            Sign up
          </Link>
        </nav>
      </div>
    </footer>
  );
}
