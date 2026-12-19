import { createFileRoute } from "@tanstack/react-router";

import { AuthScreen } from "@/components/app/auth";
import { pageHead } from "@/lib/format";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Log in", "Log in to LIFEGUARD AI to see your documents, expenses and reminders."),
  component: () => <AuthScreen mode="login" />,
});
