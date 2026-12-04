import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/app/Logo";
import { GoogleButton } from "@/components/app/GoogleButton";
import { signInWithGreatLakesGoogle } from "@/lib/auth";
import { isCampusEmail } from "@/lib/campus";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — CampuSwap" },
      {
        name: "description",
        content: "Sign in to CampuSwap with your @greatlakes.edu.in Google account.",
      },
      { property: "og:title", content: "Sign in — CampuSwap" },
      { property: "og:description", content: "Verified Great Lakes students only." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const route = (email: string | undefined) => {
      if (cancelled) return;
      qc.invalidateQueries({ queryKey: ["me"] });
      navigate({ to: isCampusEmail(email) ? "/market" : "/access-denied", replace: true });
    };
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) route(data.session.user.email);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) route(session.user.email);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [navigate, qc]);

  async function signIn() {
    setLoading(true);
    const result = await signInWithGreatLakesGoogle();
    if (result.error) {
      toast.error("Google sign-in didn't complete", { description: result.error.message });
      setLoading(false);
      return;
    }
    if (result.redirected) return;
    // Session set by the popup flow; onAuthStateChange routes us.
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-hero p-12 text-on-navy lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 grid-pattern opacity-60" />
        <Link to="/" className="relative">
          <Logo light />
        </Link>
        <div className="relative">
          <h2 className="text-4xl font-bold leading-tight">
            One marketplace.
            <br />
            Only Great Lakes.
          </h2>
          <ul className="mt-8 space-y-4 text-on-navy-muted">
            <li className="flex items-center gap-3">
              <BadgeCheck className="size-5 text-teal" /> Every seller is a verified student or
              staff member
            </li>
            <li className="flex items-center gap-3">
              <Lock className="size-5 text-teal" /> No hostel rooms, no payment details collected
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck className="size-5 text-teal" /> Moderated by the Student Council
            </li>
          </ul>
        </div>
        <p className="relative text-sm text-on-navy-muted">
          Great Lakes Institute of Management, Chennai
        </p>
      </div>

      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm animate-fade-up">
          <Link to="/" className="lg:hidden">
            <Logo />
          </Link>
          <h1 className="mt-10 text-3xl font-bold lg:mt-0">Welcome to CampuSwap</h1>
          <p className="mt-2 text-muted-foreground">
            Sign in with your{" "}
            <span className="font-semibold text-foreground">@greatlakes.edu.in</span> Google
            account.
          </p>
          <div className="mt-8">
            <GoogleButton onClick={signIn} loading={loading} label="Sign in with Google" />
          </div>
          <div className="mt-6 rounded-2xl border bg-teal-soft/50 p-4 text-sm text-muted-foreground">
            Personal Gmail and other email addresses are not accepted. This keeps CampuSwap safe and
            campus-only.
          </div>
        </div>
      </div>
    </div>
  );
}
