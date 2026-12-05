import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, LogIn, MapPin, SearchCheck, Sparkles, Store } from "lucide-react";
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
        <section className="grid min-h-[calc(100svh-65px)] grid-cols-1 items-center gap-10 border-b border-border py-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 lg:py-14">
          <div className="max-w-[660px]">
            <span className="inline-flex items-center rounded-[4px] bg-secondary px-2.5 py-1 font-mono text-xs font-medium text-muted-foreground">
              Verified @greatlakes.edu.in accounts only
            </span>
            <h1 className="mt-4 mb-5 font-display text-[clamp(2.75rem,5.8vw,4.9rem)] font-normal leading-[1.02] tracking-normal text-balance">
              Campus essentials, passed down <em className="italic text-primary">room to room.</em>
            </h1>
            <p className="mb-7 max-w-[540px] text-[1.05rem] leading-relaxed text-muted-foreground text-pretty">
              CampuSwap is a 100% free, zero-commission campus charity tool for Great Lakes Chennai.
              Buy, rent, or give away textbooks, kettles, formals, and furniture with verified
              classmates. No ads, direct WhatsApp handoff.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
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

            <div className="mt-10 grid max-w-md grid-cols-2 gap-6 border-t border-border pt-5">
              <div>
                <span className="block font-mono text-[1.35rem] font-medium tabular-nums">₹0</span>
                <span className="text-xs text-muted-foreground">Charity · Zero fees</span>
              </div>
              <div>
                <span className="block font-mono text-[1.35rem] font-medium tabular-nums">60s</span>
                <span className="text-xs text-muted-foreground">To post an item</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card/60 p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-border pb-3.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Three boards · One campus
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                <span className="size-1.5 rounded-full bg-primary" />
                Live on campus
              </span>
            </div>

            <div className="divide-y divide-border">
              <div className="flex items-start gap-3.5 py-4">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
                  <Store className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xl font-normal text-foreground">
                      Marketplace
                    </span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      14d active
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Textbooks, kettles, cycles, mattresses, and placement formals — priced to move
                    or free.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 py-4">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
                  <Sparkles className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xl font-normal text-foreground">
                      ISO Wishboard
                    </span>
                    <span className="font-mono text-xs text-primary tabular-nums">
                      Urgent first
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Need a blazer or scientific calculator before tomorrow&apos;s panel? Post a
                    request and classmates ping you.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 pt-4">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
                  <SearchCheck className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xl font-normal text-foreground">
                      Lost &amp; Found
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums">
                      <MapPin className="size-3" /> 7d board
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Report misplaced keys, AirPods, or ID cards with photos and campus spot.
                  </p>
                </div>
              </div>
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
          <span>Made for Great Lakes Institute of Management, Chennai.</span>
        </div>
      </footer>
    </div>
  );
}
