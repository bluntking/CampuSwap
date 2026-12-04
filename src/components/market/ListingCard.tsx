import { formatDistanceToNowStrict } from "date-fns";
import { ImageOff } from "lucide-react";
import type { Listing } from "@/lib/data";
import { CONDITION_LABEL, discountPercent, formatINR, priceLabel } from "@/lib/campus";
import { DealBadge, StatusBadge } from "@/components/app/Badges";
import { cn } from "@/lib/utils";

export function ListingCard({
  listing,
  imageUrl,
  categoryName,
  onSelect,
  index = 0,
}: {
  listing: Listing;
  imageUrl?: string | undefined;
  categoryName: string;
  onSelect: () => void;
  index?: number;
}) {
  const off = listing.deal_type === "freebie" ? null : discountPercent(listing.price, listing.mrp);
  const inactive = listing.status !== "active";

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group grid w-full cursor-pointer grid-cols-[96px_minmax(0,1fr)] gap-3.5 rounded-[10px] border bg-card p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/25 active:scale-[0.98] animate-[tilePop_260ms_cubic-bezier(0.23,1,0.32,1)_both]"
      style={{ animationDelay: `${Math.min(index * 30, 180)}ms` }}
    >
      <div className="relative size-24 shrink-0 overflow-hidden rounded-[7px] border bg-background">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={listing.title}
            loading="lazy"
            className={cn(
              "size-full object-cover transition-transform duration-300 group-hover:scale-105",
              inactive && "grayscale",
            )}
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <ImageOff className="size-5" />
            <span className="font-mono text-[10px]">No photo</span>
          </div>
        )}
        {listing.images.length > 0 && (
          <span className="absolute bottom-1 right-1 rounded-[3px] border bg-background/90 px-1 py-0.5 font-mono text-[10px] leading-none text-muted-foreground tabular-nums">
            {listing.images.length} img
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-2.5">
          <h3 className="line-clamp-2 font-serif text-[1.35rem] font-normal leading-[1.12] tracking-tight text-foreground">
            {listing.title}
          </h3>
          <div className="shrink-0 text-right">
            <div
              className={cn(
                "font-mono text-[0.96rem] font-medium whitespace-nowrap tabular-nums",
                listing.deal_type === "freebie" ? "text-freebie" : "text-foreground",
              )}
            >
              {priceLabel(listing.deal_type, listing.price)}
            </div>
            {(listing.mrp != null && Number(listing.mrp) > 0 && Number(listing.price) > 0) ||
            off != null ? (
              <div className="mt-0.5 flex items-center justify-end gap-1.5 font-mono text-[11px] tabular-nums">
                {listing.mrp != null && Number(listing.mrp) > 0 && Number(listing.price) > 0 && (
                  <span className="text-muted-foreground line-through">
                    {formatINR(listing.mrp)}
                  </span>
                )}
                {off != null && <span className="font-semibold text-primary">-{off}%</span>}
              </div>
            ) : null}
          </div>
        </div>

        <p className="mt-1.5 mb-2.5 line-clamp-2 text-[0.84rem] leading-snug text-muted-foreground">
          {listing.description}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 font-mono text-[0.73rem] text-muted-foreground">
          <span
            className="truncate tabular-nums"
            title={`${categoryName} · ${CONDITION_LABEL[listing.condition]}`}
          >
            {listing.seller_name} · {listing.seller_batch} ·{" "}
            {formatDistanceToNowStrict(new Date(listing.created_at), { addSuffix: true })}
          </span>
          <span className="shrink-0">
            {inactive ? (
              <StatusBadge status={listing.status} />
            ) : (
              <DealBadge deal={listing.deal_type} />
            )}
          </span>
        </div>
      </div>
    </button>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3.5 rounded-[10px] border bg-card p-3.5">
      <div className="size-24 animate-pulse rounded-[7px] bg-muted" />
      <div className="flex flex-col gap-2">
        <div className="flex justify-between gap-2">
          <div className="h-5 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-5 w-14 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="mt-auto h-3 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
