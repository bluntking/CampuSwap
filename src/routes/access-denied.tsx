import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/Logo";
import { signOutEverywhere } from "@/lib/auth";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/campus";

export const Route = createFileRoute("/access-denied")({
  head: () => ({
    meta: [
      { title: "Great Lakes accounts only — CampuSwap" },
      {
        name: "description",
        content: "CampuSwap is only available to @greatlakes.edu.in accounts.",
      },
      { property: "og:title", content: "Great Lakes accounts only — CampuSwap" },
      { property: "og:description", content: "Sign in with your Great Lakes Google account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccessDenied,
});

function AccessDenied() {
  const [email, setEmail] = useState<string | null>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  async function switchAccount() {
    await signOutEverywhere(qc);
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Logo />
      <div className="mt-10 flex size-16 items-center justify-center rounded-2xl bg-urgent-soft text-urgent">
        <ShieldX className="size-8" />
      </div>
      <h1 className="mt-6 text-3xl font-bold">Great Lakes accounts only</h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        {email ? (
          <>
            You signed in as <span className="font-semibold text-foreground">{email}</span>.{" "}
          </>
        ) : null}
        CampuSwap only accepts verified Google accounts ending in{" "}
        <span className="font-semibold text-foreground">@{ALLOWED_EMAIL_DOMAIN}</span>.
      </p>
      <Button variant="teal" size="lg" className="mt-8" onClick={switchAccount}>
        Use my Great Lakes account
      </Button>
    </div>
  );
}
