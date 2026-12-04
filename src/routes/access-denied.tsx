import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldX } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/Logo";
import { signInWithGreatLakesGoogle, signOutEverywhere } from "@/lib/auth";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/campus";
import { errorMessage } from "@/lib/data";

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
  const [loading, setLoading] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  async function switchAccount() {
    setLoading(true);
    try {
      await signOutEverywhere(qc);
      const result = await signInWithGreatLakesGoogle();
      if (result.error) {
        toast.error("Google sign-in didn't complete", { description: result.error.message });
        setLoading(false);
        navigate({ to: "/", replace: true });
      }
    } catch (e) {
      toast.error(errorMessage(e));
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Link to="/" aria-label="CampuSwap home">
        <Logo />
      </Link>
      <div className="mt-10 flex size-14 items-center justify-center rounded-[10px] border border-border bg-card text-primary">
        <ShieldX className="size-7" />
      </div>
      <h1 className="mt-6 font-display text-4xl font-normal tracking-normal">
        Great Lakes accounts only
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        {email ? (
          <>
            You signed in as <span className="font-mono text-foreground">{email}</span>.{" "}
          </>
        ) : null}
        CampuSwap only accepts verified Google accounts ending in{" "}
        <span className="font-mono text-foreground">@{ALLOWED_EMAIL_DOMAIN}</span>.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" onClick={switchAccount} disabled={loading}>
          {loading ? "Redirecting to Google..." : "Use my Great Lakes account"}
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
