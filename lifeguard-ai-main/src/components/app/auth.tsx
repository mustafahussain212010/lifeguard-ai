import { Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn, signUp, useAccount } from "@/lib/data";

import { Field, Logo, useHydrated } from "./ui";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const account = useAccount();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (hydrated && account) void navigate({ to: "/dashboard", replace: true });
  }, [hydrated, account, navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (isSignup && name.trim().length < 2) next["name"] = "Enter your name.";
    if (!EMAIL.test(email.trim())) next["email"] = "Enter a valid email address.";
    if (isSignup && password.length < 8) next["password"] = "Use at least 8 characters.";
    if (!isSignup && password.length === 0) next["password"] = "Enter your password.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = isSignup
        ? await signUp({ name, email, password })
        : await signIn(email, password);
      if (!result.ok) {
        setErrors({ form: result.error });
        return;
      }
      toast.success(isSignup ? "Account created. Welcome!" : "Welcome back!");
      await navigate({ to: "/dashboard" });
    } catch {
      setErrors({ form: "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="rise relative w-full max-w-md">
        <Link to="/" className="mb-8 flex justify-center" aria-label="LIFEGUARD AI home">
          <Logo className="text-lg" />
        </Link>
        <div className="glass rounded-2xl p-6 shadow-glow sm:p-8">
          <h1 className="text-2xl font-semibold">
            {isSignup ? "Create your account" : "Log in to your account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isSignup
              ? "Your control center will be ready in a moment."
              : "Pick up where you left off."}
          </p>
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            {isSignup ? (
              <Field label="Full name" htmlFor="name" error={errors["name"]}>
                <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            ) : null}
            <Field label="Email" htmlFor="email" error={errors["email"]}>
              <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password" htmlFor="password" error={errors["password"]}>
              <div className="relative">
                <Input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center text-muted-foreground hover:text-foreground"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            {errors["form"] ? (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {errors["form"]}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {isSignup ? "Create account" : "Log in"}
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {isSignup ? "Already have an account? " : "New to LIFEGUARD AI? "}
            <Link to={isSignup ? "/login" : "/signup"} className="font-semibold text-primary hover:underline">
              {isSignup ? "Log in" : "Create one"}
            </Link>
          </p>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Preview version: your account is saved in this browser only.
        </p>
      </div>
    </div>
  );
}
