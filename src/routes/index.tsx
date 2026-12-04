import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Coffee,
  Shirt,
  BedDouble,
  Laptop,
  Bike,
  Gift,
  MessageCircle,
  Search,
  Sparkles,
  Timer,
  IndianRupee,
} from "lucide-react";
import heroImg from "@/assets/hero-campus-essentials.jpg";
import { Logo } from "@/components/app/Logo";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampuSwap — Buy, sell & swap at Great Lakes Chennai" },
      {
        name: "description",
        content:
          "The verified marketplace for Great Lakes students: textbooks, kettles, formals, mattresses, tech and freebies. Plus an ISO wishboard. Free forever.",
      },
      { property: "og:title", content: "CampuSwap — Buy, sell & swap at Great Lakes Chennai" },
      {
        property: "og:description",
        content:
          "Stop scrolling WhatsApp groups. Find campus essentials from verified Great Lakes students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const CATS = [
  { icon: BookOpen, name: "Textbooks & Case Packs" },
  { icon: Coffee, name: "Appliances & Kettles" },
  { icon: Shirt, name: "Placement Formals" },
  { icon: BedDouble, name: "Mattresses & Furniture" },
  { icon: Laptop, name: "Electronics & Tech" },
  { icon: Bike, name: "Cycles & Sports" },
  { icon: Gift, name: "Freebies & Misc" },
];

function Landing() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  const cta = signedIn ? (
    <Button asChild variant="hero" size="xl">
      <Link to="/market">
        Open marketplace <ArrowRight />
      </Link>
    </Button>
  ) : (
    <Button asChild variant="hero" size="xl">
      <Link to="/auth">
        Sign in with Great Lakes Google <ArrowRight />
      </Link>
    </Button>
  );

  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden bg-hero text-on-navy">
        <div className="absolute inset-0 grid-pattern opacity-60" />
        <header className="relative mx-auto flex h-20 max-w-6xl items-center justify-between px-5">
          <Logo light />
          <div className="flex items-center gap-2">
            <ThemeToggle variant="heroOutline" />
            <Button asChild variant="heroOutline" className="hidden sm:inline-flex">
              <Link to={signedIn ? "/market" : "/auth"}>
                {signedIn ? "Marketplace" : "Sign in"}
              </Link>
            </Button>
          </div>
        </header>

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-6 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-12">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-on-navy/20 bg-on-navy/10 px-3 py-1 text-xs font-semibold text-on-navy-muted">
              <BadgeCheck className="size-4 text-teal" /> Only for @greatlakes.edu.in accounts
            </span>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl">
              Your campus,
              <br />
              <span className="bg-gradient-teal bg-clip-text text-transparent">re-loved.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-on-navy-muted">
              Buy, sell, rent or give away textbooks, kettles, formals and more — with verified
              Great Lakes classmates. No buried WhatsApp messages. No commissions. Ever.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              {cta}
              <span className="text-sm text-on-navy-muted">Free · Takes 60 seconds to list</span>
            </div>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="absolute -inset-4 rounded-[2rem] bg-teal/20 blur-3xl" />
            <img
              src={heroImg}
              alt="Pre-owned campus essentials: textbooks, kettle, blazer, laptop and tennis racket"
              width={1600}
              height={1104}
              className="relative aspect-[4/3] w-full rounded-[1.75rem] border border-on-navy/15 object-cover shadow-lift"
            />
            <div className="absolute -bottom-5 -left-3 flex items-center gap-3 rounded-2xl bg-card p-3 pr-4 text-card-foreground shadow-lift animate-float sm:-left-6">
              <span className="flex size-10 items-center justify-center rounded-xl bg-freebie-soft text-freebie">
                <Gift className="size-5" />
              </span>
              <div>
                <div className="text-sm font-bold">Freebies</div>
                <div className="text-xs text-muted-foreground">Always ₹0, always local</div>
              </div>
            </div>
            <div className="absolute -right-2 -top-4 flex items-center gap-2 rounded-2xl bg-card px-3 py-2 text-card-foreground shadow-lift sm:-right-5">
              <MessageCircle className="size-4 text-whatsapp" />
              <span className="text-xs font-bold">Chat on WhatsApp</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold sm:text-4xl">Everything a B-school hostel runs on.</h2>
          <p className="mt-3 text-muted-foreground">
            Seven categories, built around how Great Lakes actually lives.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {CATS.map((c, i) => (
            <div
              key={c.name}
              className="group flex flex-col items-start gap-3 rounded-2xl border bg-card p-4 shadow-card transition-all hover:-translate-y-1 hover:shadow-lift animate-fade-up"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-teal-soft text-teal transition-colors group-hover:bg-teal group-hover:text-teal-foreground">
                <c.icon className="size-5" />
              </span>
              <span className="text-sm font-semibold leading-tight">{c.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y bg-surface">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-20 md:grid-cols-3">
          {[
            {
              icon: Timer,
              title: "List in 60 seconds",
              body: "Title, price, a photo. Your name, batch and WhatsApp fill in automatically.",
            },
            {
              icon: Search,
              title: "Find it fast",
              body: "Search, category filters, Freebies, Under ₹500 and Rent — sorted the way you want.",
            },
            {
              icon: Sparkles,
              title: "ISO Wishboard",
              body: "Can't find it? Post an 'In Search Of' request. Urgent asks get pinned to the top.",
            },
          ].map((f) => (
            <div key={f.title} className="rounded-3xl border bg-card p-7 shadow-card">
              <f.icon className="size-7 text-teal" />
              <h3 className="mt-5 text-xl font-bold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-hero p-10 text-on-navy sm:p-14">
          <div className="absolute inset-0 grid-pattern opacity-50" />
          <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-3xl font-bold sm:text-4xl">Zero fees. Zero middlemen.</h2>
              <p className="mt-2 flex items-center gap-2 text-on-navy-muted">
                <IndianRupee className="size-4" /> Settle directly on WhatsApp, hand over on campus.
              </p>
            </div>
            {cta}
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row">
          <Logo />
          <span>Made for Great Lakes Institute of Management, Chennai.</span>
        </div>
      </footer>
    </div>
  );
}
