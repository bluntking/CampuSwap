import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Clock, ImageOff, LayoutList, Plus, SearchCheck, Sparkles } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/app/EmptyState";
import { PageHeader } from "@/components/app/PageHeader";
import { DealBadge, StatusBadge } from "@/components/app/Badges";
import { OwnerActions } from "@/components/market/OwnerActions";
import { IsoCard } from "@/components/iso/IsoCard";
import { IsoFormDialog } from "@/components/iso/IsoFormDialog";
import { useIsoMutations } from "@/components/iso/useIsoMutations";
import { LostFoundCard } from "@/components/lost-found/LostFoundCard";
import { LostFoundFormDialog } from "@/components/lost-found/LostFoundFormDialog";
import { useLostFoundMutations } from "@/components/lost-found/useLostFoundMutations";
import {
  categoriesQuery,
  myIsoQuery,
  myListingsQuery,
  myLostFoundQuery,
  type Listing,
} from "@/lib/data";
import { isListingStale, priceLabel } from "@/lib/campus";
import { useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";

export const Route = createFileRoute("/_authenticated/_app/my-listings")({
  head: () => ({
    meta: [
      { title: "My Listings — CampuSwap" },
      { name: "description", content: "Manage your CampuSwap listings and ISO requests." },
      { property: "og:title", content: "My Listings — CampuSwap" },
      { property: "og:description", content: "Mark items sold, fulfil requests, delete posts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(myListingsQuery(context.me.user.id)),
      context.queryClient.ensureQueryData(myIsoQuery(context.me.user.id)),
      context.queryClient.ensureQueryData(myLostFoundQuery(context.me.user.id)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]),
  component: MyListings,
});

const RANK: Record<string, number> = {
  active: 0,
  open: 0,
  sold: 1,
  fulfilled: 1,
  resolved: 1,
  cancelled: 2,
  removed: 3,
};

function MyListings() {
  const me = useMe();
  const { data: listings } = useSuspenseQuery(myListingsQuery(me.user.id));
  const { data: isos } = useSuspenseQuery(myIsoQuery(me.user.id));
  const { data: lostFound } = useSuspenseQuery(myLostFoundQuery(me.user.id));
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { setStatus, remove } = useIsoMutations();
  const lfMutations = useLostFoundMutations();
  const sortedListings = [...listings].sort(
    (a, b) =>
      (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) ||
      Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const sortedIsos = [...isos].sort(
    (a, b) =>
      (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) ||
      Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const sortedLostFound = [...lostFound].sort(
    (a, b) =>
      (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) ||
      Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const images = useSignedImages([
    ...listings.map((l) => l.images[0]).filter(Boolean),
    ...lostFound.map((p) => p.images[0]).filter(Boolean),
  ]);
  const activeCount = listings.filter((l) => l.status === "active" && !isListingStale(l)).length;
  const staleCount = listings.filter((l) => isListingStale(l)).length;
  const soldCount = listings.filter((l) => l.status === "sold").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Ledger"
        title="My Listings"
        subtitle={`${activeCount} active${staleCount > 0 ? ` · ${staleCount} expired` : ""} · ${soldCount} sold · ${isos.filter((i) => i.status === "open").length} open requests`}
        action={
          <Button asChild variant="default">
            <Link to="/sell">
              <Plus /> New listing
            </Link>
          </Button>
        }
      />

      <Tabs defaultValue="listings">
        <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-lg border border-border bg-muted p-1">
          <TabsTrigger value="listings" className="rounded-md px-4 font-mono text-xs tabular-nums">
            Items ({listings.length})
          </TabsTrigger>
          <TabsTrigger value="requests" className="rounded-md px-4 font-mono text-xs tabular-nums">
            ISO Requests ({isos.length})
          </TabsTrigger>
          <TabsTrigger
            value="lost-found"
            className="rounded-md px-4 font-mono text-xs tabular-nums"
          >
            Lost & Found ({lostFound.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="listings" className="mt-5 space-y-2.5">
          {sortedListings.length === 0 ? (
            <EmptyState
              icon={LayoutList}
              title="You haven't listed anything yet"
              description="Turn clutter into cash (or good karma). It takes under a minute."
              action={
                <Button asChild variant="default">
                  <Link to="/sell">
                    <Plus /> Post an item
                  </Link>
                </Button>
              }
            />
          ) : (
            sortedListings.map((l) => (
              <ListingRow
                key={l.id}
                listing={l}
                image={l.images[0] ? images[l.images[0]] : undefined}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="requests" className="mt-5">
          {sortedIsos.length === 0 ? (
            <EmptyState
              tone="amber"
              icon={Sparkles}
              title="No ISO requests"
              description="Looking for something specific? Let campus know."
              action={
                <IsoFormDialog
                  trigger={
                    <Button variant="default">
                      <Plus /> Post a request
                    </Button>
                  }
                />
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedIsos.map((r, i) => (
                <IsoCard
                  key={r.id}
                  iso={r}
                  index={i}
                  categoryName={categories.find((c) => c.slug === r.category_slug)?.name ?? ""}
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
          )}
        </TabsContent>

        <TabsContent value="lost-found" className="mt-5">
          {sortedLostFound.length === 0 ? (
            <EmptyState
              icon={SearchCheck}
              title="No Lost & Found posts"
              description="Lost something or found an item on campus? Post it for 7 days."
              action={
                <LostFoundFormDialog
                  trigger={
                    <Button variant="default">
                      <Plus /> Post Lost / Found
                    </Button>
                  }
                />
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedLostFound.map((post, i) => (
                <LostFoundCard
                  key={post.id}
                  post={post}
                  imageUrls={images}
                  uid={me.user.id}
                  senderName={me.profile.full_name}
                  index={i}
                  onResolve={() =>
                    lfMutations.setStatus.mutate({ id: post.id, status: "resolved" })
                  }
                  onReopen={() => lfMutations.setStatus.mutate({ id: post.id, status: "open" })}
                  onRepost={() => lfMutations.repost.mutate(post.id)}
                  onDelete={() =>
                    window.confirm("Delete this Lost & Found post? It disappears immediately.") &&
                    lfMutations.remove.mutate({ id: post.id, images: post.images })
                  }
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ListingRow({ listing, image }: { listing: Listing; image?: string | undefined }) {
  const stale = isListingStale(listing);
  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border bg-card p-3 transition-colors sm:flex-row sm:items-center ${
        stale ? "border-primary/40 bg-accent-soft/25" : "border-border"
      } ${listing.status !== "active" ? "opacity-75" : ""}`}
    >
      <Link
        to="/listing/$id"
        params={{ id: listing.id }}
        className="flex min-w-0 flex-1 items-center gap-3 active:scale-[0.99]"
      >
        <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
          {image ? (
            <img
              src={image}
              alt=""
              className={`size-full object-cover ${listing.status !== "active" ? "grayscale" : ""}`}
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <ImageOff className="size-5" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <DealBadge deal={listing.deal_type} />
            {stale ? (
              <Badge variant="urgent">
                <Clock /> Expired · 14+ days (hidden from market)
              </Badge>
            ) : (
              <StatusBadge status={listing.status} />
            )}
          </div>
          <div className="mt-1 truncate font-display text-lg font-normal leading-snug text-foreground">
            {listing.title}
          </div>
          <div className="font-mono text-xs tabular-nums text-muted-foreground">
            {priceLabel(listing.deal_type, listing.price)} · Posted{" "}
            {format(new Date(listing.created_at), "d MMM yyyy")}
            {listing.sold_at && ` · Sold ${format(new Date(listing.sold_at), "d MMM")}`}
          </div>
        </div>
      </Link>
      <OwnerActions listing={listing} />
    </div>
  );
}
