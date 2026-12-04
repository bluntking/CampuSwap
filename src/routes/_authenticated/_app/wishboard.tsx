import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Flame, Plus, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/app/EmptyState";
import { IsoCard } from "@/components/iso/IsoCard";
import { IsoFormDialog } from "@/components/iso/IsoFormDialog";
import { useIsoMutations } from "@/components/iso/useIsoMutations";
import { categoriesQuery, isoBoardQuery, useSavedIds } from "@/lib/data";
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
      context.queryClient.ensureQueryData(isoBoardQuery),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]),
  component: Wishboard,
});

function Wishboard() {
  const me = useMe();
  const { data: requests } = useSuspenseQuery(isoBoardQuery);
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const saved = useSavedIds(me.user.id);
  const { setStatus, remove } = useIsoMutations();
  const [q, setQ] = useState("");
  const [urgency, setUrgency] = useState<Urgency | null>(null);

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
  const urgentCount = requests.filter((r) => r.urgency === "urgent_today").length;
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? "Other";

  const postBtn = (
    <Button variant="amber" size="lg">
      <Plus /> Post a request
    </Button>
  );

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-amber/40 bg-amber-soft p-6 sm:p-8">
        <div className="absolute -right-10 -top-10 size-48 rounded-full bg-amber/30 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-foreground">
              <Sparkles className="size-4" /> In Search Of
            </span>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">ISO Wishboard</h1>
            <p className="mt-1 max-w-lg text-muted-foreground">
              Can't find it in the marketplace? Ask campus. Got what someone needs? Help out on
              WhatsApp.
            </p>
            {urgentCount > 0 && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-urgent px-3 py-1 text-xs font-bold text-card">
                <Flame className="size-3.5" /> {urgentCount} urgent{" "}
                {urgentCount === 1 ? "request" : "requests"} today
              </p>
            )}
          </div>
          <IsoFormDialog trigger={postBtn} />
        </div>
      </section>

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
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
              urgency === null
                ? "border-transparent bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground",
            )}
          >
            All
          </button>
          {URGENCIES.map((u) => (
            <button
              key={u.value}
              onClick={() => setUrgency(urgency === u.value ? null : u.value)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
                urgency === u.value
                  ? "border-amber bg-amber-soft text-amber-foreground"
                  : "bg-card text-muted-foreground",
              )}
            >
              {u.short}
            </button>
          ))}
        </div>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          tone="amber"
          icon={Sparkles}
          title="No requests yet"
          description="Need a calculator before tomorrow's exam or a formal blazer for placements? Post the first ISO request."
          action={<IsoFormDialog trigger={postBtn} />}
        />
      ) : list.length === 0 ? (
        <EmptyState
          tone="amber"
          icon={Search}
          title="No matching requests"
          description="Try a different search or urgency filter."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r, i) => (
            <IsoCard
              key={r.id}
              iso={r}
              index={i}
              categoryName={catName(r.category_slug)}
              uid={me.user.id}
              senderName={me.profile.full_name}
              saved={saved.isos.has(r.id)}
              onStatus={(status) => setStatus.mutate({ id: r.id, status })}
              onDelete={() =>
                window.confirm("Delete this request? It disappears immediately.") &&
                remove.mutate(r.id)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
