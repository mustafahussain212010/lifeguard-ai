import { createFileRoute } from "@tanstack/react-router";

import { AuthScreen } from "@/components/app/auth";
import { pageHead } from "@/lib/format";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Sign up", "Create a LIFEGUARD AI account and set up your personal control center."),
  component: () => <AuthScreen mode="signup" />,
});
