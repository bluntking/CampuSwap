import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ImageOff, LayoutList, Plus, Sparkles } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/app/EmptyState";
import { DealBadge, StatusBadge } from "@/components/app/Badges";
import { OwnerActions } from "@/components/market/OwnerActions";
import { IsoCard } from "@/components/iso/IsoCard";
import { IsoFormDialog } from "@/components/iso/IsoFormDialog";
import { useIsoMutations } from "@/components/iso/useIsoMutations";
import { categoriesQuery, myIsoQuery, myListingsQuery, type Listing } from "@/lib/data";
import { priceLabel } from "@/lib/campus";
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
  component: MyListings,
});

const RANK: Record<string, number> = {
  active: 0,
  open: 0,
  sold: 1,
  fulfilled: 1,
  cancelled: 2,
  removed: 3,
};

function MyListings() {
  const me = useMe();
  const { data: listings } = useSuspenseQuery(myListingsQuery(me.user.id));
  const { data: isos } = useSuspenseQuery(myIsoQuery(me.user.id));
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { setStatus, remove } = useIsoMutations();
  const sortedListings = [...listings].sort(
    (a, b) =>
      (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || b.created_at.localeCompare(a.created_at),
  );
  const sortedIsos = [...isos].sort(
    (a, b) =>
      (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || b.created_at.localeCompare(a.created_at),
  );
  const images = useSignedImages(listings.map((l) => l.images[0]).filter(Boolean));
  const activeCount = listings.filter((l) => l.status === "active").length;
  const soldCount = listings.filter((l) => l.status === "sold").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
            Personal Ledger
          </span>
          <h1 className="mt-1 font-display text-4xl font-normal tracking-tight">My Listings</h1>
          <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
            {activeCount} active · {soldCount} sold ·{" "}
            {isos.filter((i) => i.status === "open").length} open requests
          </p>
        </div>
        <Button asChild variant="default">
          <Link to="/sell">
            <Plus /> New listing
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="listings">
        <TabsList className="h-10 rounded-lg border border-border bg-muted p-1">
          <TabsTrigger value="listings" className="rounded-md px-4 font-mono text-xs tabular-nums">
            Items ({listings.length})
          </TabsTrigger>
          <TabsTrigger value="requests" className="rounded-md px-4 font-mono text-xs tabular-nums">
            ISO Requests ({isos.length})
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
      </Tabs>
    </div>
  );
}

function ListingRow({ listing, image }: { listing: Listing; image?: string | undefined }) {
  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border border-border bg-card p-3 transition-colors sm:flex-row sm:items-center ${listing.status !== "active" ? "opacity-75" : ""}`}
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
            <StatusBadge status={listing.status} />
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
