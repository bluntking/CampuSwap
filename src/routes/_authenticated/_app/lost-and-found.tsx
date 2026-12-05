import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { LostFoundCard } from "@/components/lost-found/LostFoundCard";
import { LostFoundFormDialog } from "@/components/lost-found/LostFoundFormDialog";
import { useLostFoundMutations } from "@/components/lost-found/useLostFoundMutations";
import { isStaff, lostFoundBoardInfiniteQuery, settingsQuery } from "@/lib/data";
import { type LostFoundKind } from "@/lib/campus";
import { useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/lost-and-found")({
  head: () => ({
    meta: [
      { title: "Lost & Found — CampuSwap" },
      {
        name: "description",
        content: "Campus Lost & Found board for Great Lakes students.",
      },
      { property: "og:title", content: "Lost & Found — CampuSwap" },
      { property: "og:description", content: "Report lost items or return found ones on campus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    context.queryClient.ensureInfiniteQueryData(lostFoundBoardInfiniteQuery()),
  component: LostAndFoundPage,
});

function LostAndFoundPage() {
  const me = useMe();
  const { data: settings } = useQuery(settingsQuery);
  const { setStatus, remove } = useLostFoundMutations();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [kind, setKind] = useState<LostFoundKind | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 200);
    return () => window.clearTimeout(timer);
  }, [q]);

  const lfQuery = useInfiniteQuery({
    ...lostFoundBoardInfiniteQuery({ query: debouncedQ, kind }),
    placeholderData: keepPreviousData,
  });

  const posts = useMemo(() => lfQuery.data?.pages.flatMap((p) => p.items) ?? [], [lfQuery.data]);
  const totalCount = lfQuery.data?.pages[0]?.totalCount ?? posts.length;

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return posts.filter(
      (p) =>
        (!kind || p.kind === kind) &&
        (!s || `${p.title} ${p.description} ${p.location}`.toLowerCase().includes(s)),
    );
  }, [posts, q, kind]);

  const signedImages = useSignedImages(filtered.map((p) => p.images[0]).filter(Boolean));
  const paused = settings?.posting_paused === "true" && !isStaff(me);
  const hasFilters = q.trim() !== "" || kind !== null;

  const postBtn = (
    <Button variant="default" size="lg" disabled={paused}>
      {paused ? <Lock /> : <Plus />} {paused ? "Posting paused" : "Post Lost / Found"}
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campus Noticeboard · 7-Day Auto-Expiry"
        title="Lost & Found"
        subtitle="Lost something on campus or found someone's belongings? Connect directly on WhatsApp."
        action={<LostFoundFormDialog trigger={postBtn} />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search items or campus location"
            className="pl-9"
            aria-label="Search lost and found"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setKind(null)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-transform active:scale-[0.97]",
              kind === null
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            All ({totalCount})
          </button>
          {(
            [
              { value: "lost", label: "Lost" },
              { value: "found", label: "Found" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              onClick={() => setKind((cur) => (cur === opt.value ? null : opt.value))}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium transition-transform active:scale-[0.97]",
                kind === opt.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title={hasFilters ? "No matching posts" : "No active Lost & Found posts"}
          description={
            hasFilters
              ? "Try clearing your search or switching between Lost and Found."
              : "Nothing reported in the last 7 days. Post here if you lost or found an item."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQ("");
                  setKind(null);
                }}
              >
                Clear filters
              </Button>
            ) : (
              <LostFoundFormDialog trigger={postBtn} />
            )
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((post, i) => (
              <LostFoundCard
                key={post.id}
                post={post}
                imageUrls={signedImages}
                uid={me.user.id}
                senderName={me.profile.full_name}
                index={i}
                onResolve={() => setStatus.mutate({ id: post.id, status: "resolved" })}
                onDelete={() => remove.mutate({ id: post.id, images: post.images })}
              />
            ))}
          </div>
          {lfQuery.hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => lfQuery.fetchNextPage()}
                disabled={lfQuery.isFetchingNextPage}
              >
                {lfQuery.isFetchingNextPage ? (
                  <>
                    <Loader2 className="animate-spin" /> Loading more…
                  </>
                ) : (
                  "Load more posts"
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
