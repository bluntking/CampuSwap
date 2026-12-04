import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Gift,
  IndianRupee,
  Plus,
  Repeat,
  Search,
  SearchX,
  Store,
  X,
  LayoutGrid,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ListingCard } from "@/components/market/ListingCard";
import { EmptyState } from "@/components/app/EmptyState";
import { CategoryIcon } from "@/components/app/CategoryIcon";
import { categoriesQuery, marketQuery, useSavedIds } from "@/lib/data";
import { applyMarketFilters, type QuickFilter, type SortKey } from "@/lib/campus";
import { useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/market")({
  head: () => ({
    meta: [
      { title: "Marketplace — CampuSwap" },
      {
        name: "description",
        content:
          "Browse textbooks, appliances, formals, furniture, tech and freebies from Great Lakes students.",
      },
      { property: "og:title", content: "Marketplace — CampuSwap" },
      {
        property: "og:description",
        content: "Campus essentials from verified Great Lakes students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(marketQuery),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]),
  component: Market,
});

const QUICK: { value: QuickFilter; label: string; icon: typeof Gift }[] = [
  { value: "freebies", label: "Freebies", icon: Gift },
  { value: "under500", label: "Under ₹500", icon: IndianRupee },
  { value: "rent", label: "Rent", icon: Repeat },
];

function Market() {
  const me = useMe();
  const { data: listings } = useSuspenseQuery(marketQuery);
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const saved = useSavedIds(me.user.id);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [quick, setQuick] = useState<QuickFilter[]>([]);
  const [sort, setSort] = useState<SortKey>("newest");

  const results = useMemo(
    () => applyMarketFilters(listings, { query, category, quick, sort }),
    [listings, query, category, quick, sort],
  );
  const images = useSignedImages(results.map((l) => l.images[0]).filter(Boolean));
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? "Other";
  const hasFilters = query !== "" || category !== null || quick.length > 0 || sort !== "newest";

  function clearAll() {
    setQuery("");
    setCategory(null);
    setQuick([]);
    setSort("newest");
  }

  const toggleQuick = (q: QuickFilter) =>
    setQuick((prev) => (prev.includes(q) ? prev.filter((x) => x !== q) : [...prev, q]));

  const chip =
    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-all";
  const chipOn = "border-transparent bg-primary text-primary-foreground shadow-card";
  const chipOff = "bg-card text-muted-foreground hover:bg-accent hover:text-foreground";

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-hero p-6 text-on-navy sm:p-8">
        <div className="absolute inset-0 grid-pattern opacity-50" />
        <div className="relative">
          <p className="text-sm font-semibold text-on-navy-muted">
            Hi {me.profile.full_name.split(" ")[0]} 👋
          </p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">What are you hunting for today?</h1>
          <div className="relative mt-5 max-w-2xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search textbooks, kettles, blazers…"
              aria-label="Search listings"
              className="h-13 rounded-2xl border-0 bg-card pl-12 pr-10 text-base text-foreground shadow-lift"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setCategory(null)}
          className={cn(chip, category === null ? chipOn : chipOff)}
        >
          <LayoutGrid className="size-4" /> All
        </button>
        {categories
          .filter((c) => c.is_active)
          .map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setCategory(category === c.slug ? null : c.slug)}
              className={cn(chip, category === c.slug ? chipOn : chipOff)}
            >
              <CategoryIcon name={c.icon} className="size-4" /> {c.name}
            </button>
          ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {QUICK.map((q) => (
          <button
            key={q.value}
            type="button"
            aria-pressed={quick.includes(q.value)}
            onClick={() => toggleQuick(q.value)}
            className={cn(
              chip,
              "py-1.5 text-xs",
              quick.includes(q.value) ? "border-teal bg-teal-soft text-teal" : chipOff,
            )}
          >
            <q.icon className="size-3.5" /> {q.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground" aria-live="polite">
            <span className="font-bold text-foreground">{results.length}</span>{" "}
            {results.length === 1 ? "listing" : "listings"}
          </span>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearAll}>
              <X /> Clear all
            </Button>
          )}
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="h-8 w-[170px] rounded-lg text-xs" aria-label="Sort listings">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="price_asc">Price: Low to High</SelectItem>
              <SelectItem value="price_desc">Price: High to Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {listings.length === 0 ? (
        <EmptyState
          icon={Store}
          title="The marketplace is fresh and empty"
          description="Be the first to list something. That old kettle, last term's case packs, the blazer you wore once — someone needs it."
          action={
            <Button asChild variant="teal" size="lg">
              <Link to="/sell">
                <Plus /> Post the first item
              </Link>
            </Button>
          }
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matches"
          description="Try a different keyword or loosen the filters. Or post an ISO request so sellers can find you."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={clearAll}>
                Clear filters
              </Button>
              <Button asChild variant="amber">
                <Link to="/wishboard">Post an ISO request</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {results.map((l, i) => (
            <ListingCard
              key={l.id}
              listing={l}
              index={i}
              imageUrl={l.images[0] ? images[l.images[0]] : undefined}
              categoryName={catName(l.category_slug)}
              uid={me.user.id}
              saved={saved.listings.has(l.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
