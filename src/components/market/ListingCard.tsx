import { Link } from "@tanstack/react-router";
import { formatDistanceToNowStrict } from "date-fns";
import { ImageOff } from "lucide-react";
import type { Listing } from "@/lib/data";
import { CONDITION_LABEL, discountPercent, formatINR, priceLabel } from "@/lib/campus";
import { DealBadge, StatusBadge, VerifiedBadge } from "@/components/app/Badges";
import { SaveButton } from "@/components/app/SaveButton";
import { cn } from "@/lib/utils";

export function ListingCard({
  listing,
  imageUrl,
  categoryName,
  uid,
  saved,
  index = 0,
}: {
  listing: Listing;
  imageUrl?: string | undefined;
  categoryName: string;
  uid: string;
  saved: boolean;
  index?: number;
}) {
  const off = listing.deal_type === "freebie" ? null : discountPercent(listing.price, listing.mrp);
  const inactive = listing.status !== "active";
  return (
    <Link
      to="/listing/$id"
      params={{ id: listing.id }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lift animate-fade-up"
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={listing.title}
            loading="lazy"
            className={cn(
              "size-full object-cover transition-transform duration-500 group-hover:scale-105",
              inactive && "grayscale",
            )}
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-teal-soft to-secondary text-muted-foreground">
            <ImageOff className="size-7" />
            <span className="text-xs font-medium">No photo</span>
          </div>
        )}
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <DealBadge deal={listing.deal_type} />
          {inactive && <StatusBadge status={listing.status} />}
        </div>
        <SaveButton
          uid={uid}
          saved={saved}
          listingId={listing.id}
          className="absolute right-2.5 top-2.5"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-baseline gap-2">
          <span
            className={cn(
              "font-display text-xl font-bold",
              listing.deal_type === "freebie" ? "text-freebie" : "text-foreground",
            )}
          >
            {priceLabel(listing.deal_type, listing.price)}
          </span>
          {listing.deal_type === "rent" && Number(listing.price) > 0 && (
            <span className="text-xs font-medium text-muted-foreground">rent</span>
          )}
          {listing.mrp != null && Number(listing.mrp) > 0 && (
            <span className="text-xs text-muted-foreground line-through">
              {formatINR(listing.mrp)}
            </span>
          )}
          {off != null && <span className="text-xs font-bold text-teal">{off}% off</span>}
        </div>
        <h3 className="line-clamp-2 font-sans text-sm font-semibold leading-snug tracking-normal">
          {listing.title}
        </h3>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>{categoryName}</span>
          <span aria-hidden>·</span>
          <span>{CONDITION_LABEL[listing.condition]}</span>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 border-t pt-2.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">{listing.seller_name}</div>
            <div className="truncate text-[11px] text-muted-foreground">
              {listing.seller_batch} ·{" "}
              {formatDistanceToNowStrict(new Date(listing.created_at), { addSuffix: true })}
            </div>
          </div>
          <VerifiedBadge compact />
        </div>
      </div>
    </Link>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="aspect-[4/3] animate-pulse bg-muted" />
      <div className="space-y-2 p-3.5">
        <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
