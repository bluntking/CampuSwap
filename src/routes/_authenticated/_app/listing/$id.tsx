import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { formatDistanceToNowStrict, format } from "date-fns";
import { ArrowLeft, Clock, ImageOff, MessageCircle, PackageX, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DealBadge, StatusBadge, VerifiedBadge } from "@/components/app/Badges";
import { EmptyState } from "@/components/app/EmptyState";
import { ContactDialog } from "@/components/market/ContactDialog";
import { OwnerActions } from "@/components/market/OwnerActions";
import { categoriesQuery, listingQuery } from "@/lib/data";
import {
  CONDITION_LABEL,
  DEAL_LABEL,
  discountPercent,
  formatINR,
  isListingStale,
  priceLabel,
} from "@/lib/campus";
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
  loader: ({ context, params }) => {
    if (!z.uuid().safeParse(params.id).success) return null;
    return context.queryClient.ensureQueryData(listingQuery(params.id));
  },
  component: ListingPage,
});

function ListingPage() {
  const { id } = Route.useParams();
  const me = useMe();
  const navigate = useNavigate();
  const { data: listing } = useSuspenseQuery(listingQuery(id));
  const { data: categories = [] } = useQuery(categoriesQuery);
  const images = useSignedImages(listing?.images ?? []);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
  }, [id]);

  if (!listing) {
    return (
      <EmptyState
        icon={PackageX}
        title="This listing is gone"
        description="It was deleted by the seller or removed by a moderator."
        action={
          <Button asChild variant="default">
            <Link to="/market">Back to marketplace</Link>
          </Button>
        }
      />
    );
  }

  const mine = listing.user_id === me.user.id;
  const stale = isListingStale(listing);

  if (stale && !mine) {
    return (
      <EmptyState
        icon={Clock}
        title="This listing expired after 14 days"
        description="Listings without an update for 14 days are automatically hidden from the campus marketplace."
        action={
          <Button asChild variant="default">
            <Link to="/market">Back to marketplace</Link>
          </Button>
        }
      />
    );
  }

  const off = listing.deal_type === "freebie" ? null : discountPercent(listing.price, listing.mrp);
  const catName = categories.find((c) => c.slug === listing.category_slug)?.name ?? "";
  const safeActive = active < listing.images.length ? active : 0;
  const current = listing.images[safeActive] ? images[listing.images[safeActive]] : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <button
        type="button"
        onClick={() => {
          const sameOriginReferrer =
            typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
          if (sameOriginReferrer && window.history.length > 1) {
            window.history.back();
          } else {
            navigate({ to: "/market" });
          }
        }}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back
      </button>
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted sm:aspect-[4/3]">
            {current ? (
              <img
                src={current}
                alt={listing.title}
                className={cn("size-full object-cover", listing.status !== "active" && "grayscale")}
              />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
                <ImageOff className="size-10" />
                <span className="font-mono text-xs uppercase tracking-wider">
                  {listing.images.length ? "Loading photo…" : "No photo added"}
                </span>
              </div>
            )}
            <div className="absolute left-3 top-3 flex gap-1.5">
              <DealBadge deal={listing.deal_type} />
              {stale ? (
                <Badge variant="urgent">
                  <Clock /> Hidden · 14+ days
                </Badge>
              ) : (
                listing.status !== "active" && <StatusBadge status={listing.status} />
              )}
            </div>
          </div>
          {listing.images.length > 1 && (
            <div className="flex gap-2">
              {listing.images.map((p, i) => (
                <button
                  key={p}
                  onClick={() => setActive(i)}
                  className={cn(
                    "size-16 overflow-hidden rounded-lg border-2 bg-muted transition-transform active:scale-[0.97]",
                    i === safeActive
                      ? "border-primary"
                      : "border-transparent opacity-70 hover:opacity-100",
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
          <div className="border-b border-border pb-4">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
              {catName}
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-normal leading-tight tracking-normal sm:text-4xl">
              {listing.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <span
                className={cn(
                  "font-mono text-3xl font-medium tabular-nums sm:text-4xl",
                  listing.deal_type === "freebie" ? "text-freebie" : "text-foreground",
                )}
              >
                {priceLabel(listing.deal_type, listing.price)}
              </span>
              {listing.mrp != null && Number(listing.mrp) > 0 && (
                <span className="font-mono text-sm tabular-nums text-muted-foreground">
                  MRP <span className="line-through">{formatINR(listing.mrp)}</span>
                </span>
              )}
              {off != null && (
                <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-primary">
                  {off}% off
                </span>
              )}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-3">
              <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Deal type
              </dt>
              <dd className="mt-0.5 text-sm font-semibold">{DEAL_LABEL[listing.deal_type]}</dd>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Condition
              </dt>
              <dd className="mt-0.5 text-sm font-semibold">{CONDITION_LABEL[listing.condition]}</dd>
            </div>
          </dl>

          {listing.description && (
            <div>
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Description
              </h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                {listing.description}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
            <div className="min-w-0">
              <div className="truncate font-semibold">{listing.seller_name}</div>
              <div className="font-mono text-xs text-muted-foreground">{listing.seller_batch}</div>
              <div className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                Posted{" "}
                {formatDistanceToNowStrict(new Date(listing.created_at), { addSuffix: true })}
                {listing.sold_at && ` · Sold ${format(new Date(listing.sold_at), "d MMM")}`}
              </div>
            </div>
            <VerifiedBadge />
          </div>

          {mine ? (
            <div className="space-y-2 rounded-xl border border-dashed border-border p-4">
              <p className="text-sm font-semibold">This is your listing</p>
              {stale && (
                <p className="rounded-lg border border-primary/25 bg-accent-soft px-3 py-2 text-xs font-medium text-primary">
                  Expired · 14+ days (hidden from market). Relist it to show it to campus buyers
                  again.
                </p>
              )}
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
            <div className="rounded-xl border border-border bg-muted p-4 text-center text-sm font-medium text-muted-foreground">
              This item is no longer available.
            </div>
          )}

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            Meet on campus, inspect the item, then pay directly. CampuSwap never handles money.
          </p>
        </div>
      </div>
    </div>
  );
}
