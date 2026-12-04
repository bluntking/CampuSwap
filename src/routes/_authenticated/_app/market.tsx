import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Search, SearchX, Store, X } from "lucide-react";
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
import { ListingDetailDialog } from "@/components/market/ListingDetailDialog";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { categoriesQuery, marketInfiniteQuery } from "@/lib/data";
import { applyMarketFilters, type QuickFilter, type SortKey } from "@/lib/campus";
import { useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";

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
      context.queryClient.ensureInfiniteQueryData(marketInfiniteQuery()),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]),
  component: Market,
});

const QUICK: { value: QuickFilter; label: string }[] = [
  { value: "freebies", label: "Freebies" },
  { value: "under500", label: "Under ₹500" },
  { value: "rent", label: "Rent / Lend" },
];

function Market() {
  const me = useMe();
  const { data: categories } = useSuspenseQuery(categoriesQuery);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [quick, setQuick] = useState<QuickFilter[]>([]);
  const [sort, setSort] = useState<SortKey>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  const market = useInfiniteQuery({
    ...marketInfiniteQuery({ query: debouncedQuery, category, quick, sort }),
    placeholderData: keepPreviousData,
  });

  const listings = useMemo(() => market.data?.pages.flatMap((p) => p.items) ?? [], [market.data]);
  const totalCount = market.data?.pages[0]?.totalCount ?? listings.length;
  const selectedListing = useMemo(
    () => (selectedId ? (listings.find((l) => l.id === selectedId) ?? null) : null),
    [listings, selectedId],
  );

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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campus Exchange"
        title="Marketplace"
        subtitle="Textbooks, kettles, formals and essentials from verified Great Lakes classmates."
      />
      <div className="flex flex-col gap-3 border-b pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search kettles, Kotler, blazers, cycles…"
              aria-label="Search listings"
              className="h-10 rounded-[7px] bg-card pl-9 pr-9 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select
            value={category ?? "all"}
            onValueChange={(v) => setCategory(v === "all" ? null : v)}
          >
            <SelectTrigger
              className="h-10 w-full rounded-[7px] bg-card text-sm sm:w-[210px]"
              aria-label="Category"
            >
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories
                .filter((c) => c.is_active)
                .map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {c.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger
              className="h-10 w-full rounded-[7px] bg-card text-sm sm:w-[175px]"
              aria-label="Sort listings"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="price_asc">Price: low to high</SelectItem>
              <SelectItem value="price_desc">Price: high to low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {QUICK.map((q) => (
            <button
              key={q.value}
              type="button"
              aria-pressed={quick.includes(q.value)}
              onClick={() => toggleQuick(q.value)}
              className="hw-toggle"
            >
              <span className="hw-led" aria-hidden="true" />
              {q.label}
            </button>
          ))}

          <div className="ml-auto flex items-center gap-2.5">
            <span
              className="font-mono text-xs text-muted-foreground tabular-nums"
              aria-live="polite"
            >
              <span className="font-semibold text-foreground">{totalCount}</span>{" "}
              {totalCount === 1 ? "listing" : "listings"}
            </span>
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                className="h-8 rounded-[7px] px-2.5 font-mono text-xs"
              >
                <X className="size-3.5" /> Clear all
              </Button>
            )}
          </div>
        </div>
      </div>

      {!hasFilters && listings.length === 0 && !market.isPending ? (
        <EmptyState
          icon={Store}
          title="The marketplace is fresh and empty"
          description="Be the first to list something. That old kettle, last term's case packs, the blazer you wore once — someone needs it."
          action={
            <Button asChild size="lg" className="rounded-[7px]">
              <Link to="/sell">
                <Plus /> Post the first item
              </Link>
            </Button>
          }
        />
      ) : results.length === 0 && !market.isFetching ? (
        <EmptyState
          icon={SearchX}
          title="No matches"
          description="Try a different keyword or loosen the filters. Or post an ISO request so sellers can find you."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={clearAll} className="rounded-[7px]">
                Clear filters
              </Button>
              <Button asChild className="rounded-[7px]">
                <Link to="/wishboard">Post an ISO request</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {results.map((l, i) => (
              <ListingCard
                key={l.id}
                listing={l}
                index={i}
                imageUrl={l.images[0] ? images[l.images[0]] : undefined}
                categoryName={catName(l.category_slug)}
                onSelect={() => setSelectedId(l.id)}
              />
            ))}
          </div>
          {market.hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => market.fetchNextPage()}
                disabled={market.isFetchingNextPage}
              >
                {market.isFetchingNextPage && <Loader2 className="animate-spin" />} Load more
                listings
              </Button>
            </div>
          )}
        </div>
      )}

      <ListingDetailDialog
        listing={selectedListing}
        open={selectedListing !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        categoryName={selectedListing ? catName(selectedListing.category_slug) : ""}
        uid={me.user.id}
        senderName={me.profile.full_name}
      />
    </div>
  );
}
