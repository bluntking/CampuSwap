import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/app/EmptyState";
import { ListingCard } from "@/components/market/ListingCard";
import { IsoCard } from "@/components/iso/IsoCard";
import { categoriesQuery, savedQuery, type IsoRequest, type Listing } from "@/lib/data";
import { useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";

export const Route = createFileRoute("/_authenticated/_app/saved")({
  head: () => ({
    meta: [
      { title: "Saved Items — CampuSwap" },
      { name: "description", content: "Your bookmarked listings and ISO requests." },
      { property: "og:title", content: "Saved Items — CampuSwap" },
      { property: "og:description", content: "Everything you bookmarked on CampuSwap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Saved,
});

function Saved() {
  const me = useMe();
  const { data: saved } = useSuspenseQuery(savedQuery(me.user.id));
  const { data: categories = [] } = useQuery(categoriesQuery);
  // RLS hides removed/deleted posts, so the join comes back null for them.
  const listings = saved
    .map((s) => s.listing as Listing | null)
    .filter((l): l is Listing => !!l && l.status !== "removed");
  const isos = saved
    .map((s) => s.iso as IsoRequest | null)
    .filter((i): i is IsoRequest => !!i && i.status !== "removed");
  const images = useSignedImages(listings.map((l) => l.images[0]).filter(Boolean));
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Saved Items</h1>
        <p className="mt-1 text-muted-foreground">Bookmarks to come back to.</p>
      </div>
      <Tabs defaultValue="listings">
        <TabsList className="h-11 rounded-xl">
          <TabsTrigger value="listings" className="rounded-lg px-4">
            Items ({listings.length})
          </TabsTrigger>
          <TabsTrigger value="requests" className="rounded-lg px-4">
            ISO Requests ({isos.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="listings" className="mt-5">
          {listings.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="Nothing saved yet"
              description="Tap the bookmark on any item to keep it here."
              action={
                <Button asChild variant="teal">
                  <Link to="/market">Browse marketplace</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {listings.map((l, i) => (
                <ListingCard
                  key={l.id}
                  listing={l}
                  index={i}
                  imageUrl={l.images[0] ? images[l.images[0]] : undefined}
                  categoryName={catName(l.category_slug)}
                  uid={me.user.id}
                  saved
                />
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="requests" className="mt-5">
          {isos.length === 0 ? (
            <EmptyState
              tone="amber"
              icon={Bookmark}
              title="No saved requests"
              description="Bookmark ISO requests you might be able to help with later."
              action={
                <Button asChild variant="amber">
                  <Link to="/wishboard">Open wishboard</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {isos.map((r) => (
                <IsoCard
                  key={r.id}
                  iso={r}
                  categoryName={catName(r.category_slug)}
                  uid={me.user.id}
                  senderName={me.profile.full_name}
                  saved
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
