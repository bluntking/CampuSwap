import { createFileRoute } from "@tanstack/react-router";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Plus, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { IsoCard } from "@/components/iso/IsoCard";
import { IsoFormDialog } from "@/components/iso/IsoFormDialog";
import { useIsoMutations } from "@/components/iso/useIsoMutations";
import { categoriesQuery, isoBoardInfiniteQuery, isStaff, settingsQuery } from "@/lib/data";
import { sortIsoRequests, URGENCIES, type Urgency } from "@/lib/campus";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/wishboard")({
  head: () => ({
    meta: [
      { title: "ISO Wishboard — CampuSwap" },
      {
        name: "description",
        content: "See what Great Lakes students are searching for and help out on WhatsApp.",
      },
      { property: "og:title", content: "ISO Wishboard — CampuSwap" },
      { property: "og:description", content: "In Search Of: campus requests, urgent first." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureInfiniteQueryData(isoBoardInfiniteQuery()),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]),
  component: Wishboard,
});

function Wishboard() {
  const me = useMe();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: settings } = useQuery(settingsQuery);
  const { setStatus, remove } = useIsoMutations();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [urgency, setUrgency] = useState<Urgency | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 200);
    return () => window.clearTimeout(timer);
  }, [q]);

  const isoQuery = useInfiniteQuery({
    ...isoBoardInfiniteQuery({ query: debouncedQ, urgency }),
    placeholderData: keepPreviousData,
  });
  const requests = useMemo(
    () => isoQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [isoQuery.data],
  );
  const totalCount = isoQuery.data?.pages[0]?.totalCount ?? requests.length;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return sortIsoRequests(
      requests.filter(
        (r) =>
          (!urgency || r.urgency === urgency) &&
          (!s || `${r.item_name} ${r.description}`.toLowerCase().includes(s)),
      ),
    );
  }, [requests, q, urgency]);
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? "Other";
  const paused = settings?.posting_paused === "true" && !isStaff(me);
  const hasFilters = q.trim() !== "" || urgency !== null;

  const postBtn = (
    <Button variant="default" size="lg" disabled={paused}>
      {paused ? <Lock /> : <Plus />} {paused ? "Posting paused" : "Post a request"}
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="In Search Of · Campus Requests"
        title="ISO Wishboard"
        subtitle="Can't find it in the marketplace? Ask campus or help out on WhatsApp."
        action={<IsoFormDialog trigger={postBtn} />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search requests"
            className="pl-9"
            aria-label="Search requests"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setUrgency(null)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-transform active:scale-[0.97]",
              urgency === null
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            All ({totalCount})
          </button>
          {URGENCIES.map((u) => (
            <button
              key={u.value}
              onClick={() => setUrgency(urgency === u.value ? null : u.value)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-transform active:scale-[0.97]",
                urgency === u.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {u.short}
            </button>
          ))}
        </div>
      </div>

      {!hasFilters && requests.length === 0 && !isoQuery.isPending ? (
        <EmptyState
          tone="amber"
          icon={Sparkles}
          title="No requests yet"
          description="Need a calculator before tomorrow's exam or a formal blazer for placements? Post the first ISO request."
          action={
            paused ? (
              <p className="text-sm text-muted-foreground">
                New posts are temporarily paused by the Student Council.
              </p>
            ) : (
              <IsoFormDialog trigger={postBtn} />
            )
          }
        />
      ) : list.length === 0 && !isoQuery.isFetching ? (
        <EmptyState
          tone="amber"
          icon={Search}
          title="No matching requests"
          description="Try a different search or urgency filter."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((r, i) => (
              <IsoCard
                key={r.id}
                iso={r}
                index={i}
                categoryName={catName(r.category_slug)}
                uid={me.user.id}
                senderName={me.profile.full_name}
                onStatus={(status) => setStatus.mutate({ id: r.id, status })}
                onDelete={() =>
                  window.confirm("Delete this request? It disappears immediately.") &&
                  remove.mutate(r.id)
                }
              />
            ))}
          </div>
          {isoQuery.hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => isoQuery.fetchNextPage()}
                disabled={isoQuery.isFetchingNextPage}
              >
                {isoQuery.isFetchingNextPage && <Loader2 className="animate-spin" />} Load more
                requests
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
