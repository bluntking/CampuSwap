import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/app/Logo";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { signInWithGreatLakesGoogle } from "@/lib/auth";
import { isCampusEmail } from "@/lib/campus";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampuSwap — Buy, sell & swap at Great Lakes Chennai" },
      {
        name: "description",
        content:
          "A 100% free, zero-commission campus charity tool for Great Lakes Chennai: textbooks, kettles, formals, mattresses, tech and freebies. Plus an ISO wishboard.",
      },
      { property: "og:title", content: "CampuSwap — Buy, sell & swap at Great Lakes Chennai" },
      {
        property: "og:description",
        content:
          "Stop scrolling WhatsApp groups. Find campus essentials from verified Great Lakes students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

const OVERVIEW_ITEMS = [
  {
    num: "01",
    title: "Verified classmates only",
    body: "Sign-in is locked to @greatlakes.edu.in Google accounts so every buyer and seller lives on campus.",
  },
  {
    num: "02",
    title: "In Search Of wishboard",
    body: "Need formal shoes or a calculator before tomorrow's panel? Post an ISO and urgent asks pin to the top.",
  },
  {
    num: "03",
    title: "Direct WhatsApp handoff",
    body: "Send a pre-written message or open a blank chat straight to the seller's WhatsApp. Settle on campus.",
  },
];

function Landing() {
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSignedIn(isCampusEmail(data.session?.user?.email)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(isCampusEmail(session?.user?.email));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSignIn() {
    setLoading(true);
    const result = await signInWithGreatLakesGoogle();
    if (result.error) {
      toast.error("Google sign-in didn't complete", { description: result.error.message });
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border py-3.5">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 md:px-7">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {signedIn ? (
              <Button asChild>
                <Link to="/market">Marketplace</Link>
              </Button>
            ) : (
              <Button onClick={handleSignIn} disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 md:px-7">
        <section className="max-w-[780px] border-b border-border py-10 md:py-14">
          <span className="inline-flex items-center rounded-[4px] bg-secondary px-2 py-1 font-mono text-xs font-medium text-muted-foreground">
            Verified @greatlakes.edu.in accounts only
          </span>
          <h1 className="mt-3.5 mb-4 font-display text-[clamp(2.6rem,6vw,4.75rem)] font-normal leading-[0.98] tracking-[-0.025em] text-balance">
            Campus essentials, passed down <em className="italic text-primary">room to room.</em>
          </h1>
          <p className="mb-6 max-w-[540px] text-[1.02rem] leading-relaxed text-muted-foreground text-pretty">
            CampuSwap is a 100% free, zero-commission campus charity tool for Great Lakes Chennai.
            Buy, rent, or give away textbooks, kettles, formals, and furniture with verified
            classmates. No ads, direct WhatsApp handoff.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {signedIn ? (
              <Button asChild size="lg">
                <Link to="/market">
                  Open marketplace <ArrowRight className="size-4" />
                </Link>
              </Button>
            ) : (
              <Button size="lg" onClick={handleSignIn} disabled={loading}>
                <LogIn className="size-4" />
                {loading ? "Redirecting to Google..." : "Sign in with Great Lakes Google"}
              </Button>
            )}
            <span className="font-mono text-xs text-muted-foreground">
              Takes 5 seconds · ₹0 forever
            </span>
          </div>

          <div className="mt-8 grid max-w-md grid-cols-2 gap-6 border-t border-border pt-[18px]">
            <div>
              <span className="block font-mono text-[1.35rem] font-medium tabular-nums">₹0</span>
              <span className="text-xs text-muted-foreground">Charity · Zero fees</span>
            </div>
            <div>
              <span className="block font-mono text-[1.35rem] font-medium tabular-nums">60s</span>
              <span className="text-xs text-muted-foreground">To post an item</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 py-9 md:grid-cols-3 md:gap-9 md:py-12">
          {OVERVIEW_ITEMS.map((item) => (
            <div key={item.num}>
              <div className="mb-2 font-display text-[2.4rem] leading-none text-primary">
                {item.num}
              </div>
              <h2 className="mb-1.5 font-sans text-base font-semibold">{item.title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center justify-between gap-3 px-4 py-7 text-sm text-muted-foreground sm:flex-row md:px-7">
          <Logo />
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            <Link
              to="/animations"
              className="inline-flex min-h-[44px] items-center text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline sm:min-h-0"
            >
              Motion prototype
            </Link>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span>Made for Great Lakes Institute of Management, Chennai.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
