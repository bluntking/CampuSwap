import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { formatDistanceToNowStrict, format } from "date-fns";
import { ArrowLeft, ImageOff, MessageCircle, PackageX, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DealBadge, StatusBadge, VerifiedBadge } from "@/components/app/Badges";
import { SaveButton } from "@/components/app/SaveButton";
import { EmptyState } from "@/components/app/EmptyState";
import { ContactDialog } from "@/components/market/ContactDialog";
import { OwnerActions } from "@/components/market/OwnerActions";
import { categoriesQuery, listingQuery, useSavedIds } from "@/lib/data";
import { CONDITION_LABEL, DEAL_LABEL, discountPercent, formatINR, priceLabel } from "@/lib/campus";
import { useSignedImages } from "@/lib/images";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/listing/$id")({
  head: () => ({
    meta: [
      { title: "Listing — CampuSwap" },
      {
        name: "description",
        content: "View this item from a verified Great Lakes student and chat on WhatsApp.",
      },
      { property: "og:title", content: "Listing — CampuSwap" },
      { property: "og:description", content: "A campus essential on CampuSwap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(listingQuery(params.id)),
  component: ListingPage,
});

function ListingPage() {
  const { id } = Route.useParams();
  const me = useMe();
  const navigate = useNavigate();
  const { data: listing } = useSuspenseQuery(listingQuery(id));
  const { data: categories = [] } = useQuery(categoriesQuery);
  const saved = useSavedIds(me.user.id);
  const images = useSignedImages(listing?.images ?? []);
  const [active, setActive] = useState(0);

  if (!listing) {
    return (
      <EmptyState
        icon={PackageX}
        title="This listing is gone"
        description="It was deleted by the seller or removed by a moderator."
        action={
          <Button asChild variant="teal">
            <Link to="/market">Back to marketplace</Link>
          </Button>
        }
      />
    );
  }

  const mine = listing.user_id === me.user.id;
  const off = listing.deal_type === "freebie" ? null : discountPercent(listing.price, listing.mrp);
  const catName = categories.find((c) => c.slug === listing.category_slug)?.name ?? "";
  const current = listing.images[active] ? images[listing.images[active]] : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <button
        onClick={() =>
          window.history.length > 1 ? window.history.back() : navigate({ to: "/market" })
        }
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back
      </button>
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-3xl border bg-muted shadow-card sm:aspect-[4/3]">
            {current ? (
              <img
                src={current}
                alt={listing.title}
                className={cn("size-full object-cover", listing.status !== "active" && "grayscale")}
              />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-teal-soft to-secondary text-muted-foreground">
                <ImageOff className="size-10" />
                <span className="text-sm font-medium">
                  {listing.images.length ? "Loading photo…" : "No photo added"}
                </span>
              </div>
            )}
            <div className="absolute left-3 top-3 flex gap-1.5">
              <DealBadge deal={listing.deal_type} />
              {listing.status !== "active" && <StatusBadge status={listing.status} />}
            </div>
            <SaveButton
              uid={me.user.id}
              saved={saved.listings.has(listing.id)}
              listingId={listing.id}
              className="absolute right-3 top-3 size-10"
            />
          </div>
          {listing.images.length > 1 && (
            <div className="flex gap-2">
              {listing.images.map((p, i) => (
                <button
                  key={p}
                  onClick={() => setActive(i)}
                  className={cn(
                    "size-16 overflow-hidden rounded-xl border-2 bg-muted",
                    i === active ? "border-teal" : "border-transparent opacity-70",
                  )}
                  aria-label={`Photo ${i + 1}`}
                >
                  {images[p] && <img src={images[p]} alt="" className="size-full object-cover" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <p className="text-sm font-semibold text-teal">{catName}</p>
            <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{listing.title}</h1>
            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <span
                className={cn(
                  "font-display text-4xl font-extrabold",
                  listing.deal_type === "freebie" ? "text-freebie" : "text-foreground",
                )}
              >
                {priceLabel(listing.deal_type, listing.price)}
              </span>
              {listing.mrp != null && Number(listing.mrp) > 0 && (
                <span className="text-base text-muted-foreground">
                  MRP <span className="line-through">{formatINR(listing.mrp)}</span>
                </span>
              )}
              {off != null && (
                <span className="rounded-full bg-teal-soft px-2 py-0.5 text-sm font-bold text-teal">
                  {off}% off
                </span>
              )}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border bg-card p-3">
              <dt className="text-xs text-muted-foreground">Deal type</dt>
              <dd className="mt-0.5 text-sm font-semibold">{DEAL_LABEL[listing.deal_type]}</dd>
            </div>
            <div className="rounded-2xl border bg-card p-3">
              <dt className="text-xs text-muted-foreground">Condition</dt>
              <dd className="mt-0.5 text-sm font-semibold">{CONDITION_LABEL[listing.condition]}</dd>
            </div>
          </dl>

          {listing.description && (
            <div>
              <h2 className="font-sans text-sm font-bold tracking-normal">Description</h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {listing.description}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-card">
            <div className="min-w-0">
              <div className="truncate font-semibold">{listing.seller_name}</div>
              <div className="text-xs text-muted-foreground">{listing.seller_batch}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Posted{" "}
                {formatDistanceToNowStrict(new Date(listing.created_at), { addSuffix: true })}
                {listing.sold_at && ` · Sold ${format(new Date(listing.sold_at), "d MMM")}`}
              </div>
            </div>
            <VerifiedBadge />
          </div>

          {mine ? (
            <div className="space-y-2 rounded-2xl border border-dashed p-4">
              <p className="text-sm font-semibold">This is your listing</p>
              <OwnerActions
                listing={listing}
                afterDelete={() => navigate({ to: "/my-listings" })}
              />
            </div>
          ) : listing.status === "active" ? (
            <ContactDialog
              uid={me.user.id}
              senderName={me.profile.full_name}
              listing={listing}
              trigger={
                <Button variant="whatsapp" size="xl" className="w-full">
                  <MessageCircle className="!size-5" />{" "}
                  {listing.deal_type === "freebie" ? "Claim on WhatsApp" : "Chat on WhatsApp"}
                </Button>
              }
            />
          ) : (
            <div className="rounded-2xl bg-muted p-4 text-center text-sm font-semibold text-muted-foreground">
              This item is no longer available.
            </div>
          )}

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" />
            Meet on campus, inspect the item, then pay directly. CampuSwap never handles money.
          </p>
        </div>
      </div>
    </div>
  );
}
