import { useEffect, useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ImageOff,
  MessageCircle,
  Phone,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DealBadge, StatusBadge, VerifiedBadge } from "@/components/app/Badges";
import { OwnerActions } from "@/components/market/OwnerActions";
import {
  CONDITION_LABEL,
  INQUIRY_TEMPLATES,
  buildWhatsappLink,
  discountPercent,
  formatINR,
  formatPhone,
  listingMessage,
  priceLabel,
  type InquiryTemplate,
} from "@/lib/campus";
import { logInquiry, type Listing } from "@/lib/data";
import { useSignedImages } from "@/lib/images";
import { cn } from "@/lib/utils";

interface ListingDetailDialogProps {
  listing: Listing | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryName: string;
  uid: string;
  senderName: string;
}

export function ListingDetailDialog({
  listing,
  open,
  onOpenChange,
  categoryName,
  uid,
  senderName,
}: ListingDetailDialogProps) {
  const photos = listing?.images ?? [];
  const signed = useSignedImages(photos);
  const [photoIdx, setPhotoIdx] = useState(0);

  const defaultTemplate: InquiryTemplate =
    listing?.deal_type === "freebie" ? "claim_freebie" : "availability";
  const [template, setTemplate] = useState<InquiryTemplate>(defaultTemplate);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!listing || !open) return;
    setPhotoIdx(0);
    setTemplate(defaultTemplate);
    setMessage(listingMessage(defaultTemplate, listing, senderName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing?.id, open]);

  useEffect(() => {
    if (!listing || !open) return;
    setMessage(listingMessage(template, listing, senderName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template]);

  if (!listing) return null;

  const isOwner = listing.user_id === uid;
  const off = listing.deal_type === "freebie" ? null : discountPercent(listing.price, listing.mrp);
  const templates = INQUIRY_TEMPLATES.filter((t) =>
    listing.deal_type === "freebie" ? t.value !== "negotiate" : t.value !== "claim_freebie",
  );
  const currentPath = photos[photoIdx];
  const currentUrl = currentPath ? signed[currentPath] : undefined;

  async function copyPhone() {
    if (!listing) return;
    try {
      await navigator.clipboard.writeText(`+91${listing.whatsapp}`);
      toast.success("Number copied", { description: formatPhone(listing.whatsapp) });
    } catch {
      toast.message(formatPhone(listing.whatsapp));
    }
    logInquiry(uid, { listingId: listing.id }, "copy_phone");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl border bg-card p-0 text-card-foreground data-[state=open]:duration-300 data-[state=open]:ease-[cubic-bezier(0.34,1.56,0.64,1)]">
        <DialogHeader className="border-b px-5 py-4 pr-12 text-left">
          <div className="flex flex-wrap items-center gap-1.5">
            <DealBadge deal={listing.deal_type} />
            {listing.status !== "active" && <StatusBadge status={listing.status} />}
            <Badge variant="outline" className="font-mono text-[10px]">
              {categoryName}
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              {CONDITION_LABEL[listing.condition]}
            </Badge>
          </div>
          <DialogTitle className="pt-1 font-serif text-2xl font-normal leading-tight tracking-normal sm:text-[1.7rem]">
            {listing.title}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Listing details, photos, and WhatsApp contact options for {listing.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 p-5">
          {/* Photo gallery / carousel */}
          <div className="space-y-2.5">
            <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-lg border bg-background">
              {photos.length > 0 ? (
                <>
                  {currentUrl ? (
                    <img
                      src={currentUrl}
                      alt={`${listing.title} — photo ${photoIdx + 1}`}
                      className={cn(
                        "size-full object-contain",
                        listing.status !== "active" && "grayscale",
                      )}
                    />
                  ) : (
                    <div className="size-full animate-pulse bg-muted" />
                  )}
                  <span className="absolute bottom-2.5 left-3 rounded border bg-card/90 px-2 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {photoIdx + 1} / {photos.length}
                  </span>
                  {photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                        className="absolute left-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full border bg-card/90 text-foreground transition-transform active:scale-95 hover:border-foreground/40"
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                        className="absolute right-2.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full border bg-card/90 text-foreground transition-transform active:scale-95 hover:border-foreground/40"
                      >
                        <ChevronRight className="size-4" />
                      </button>
                    </>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
                  <ImageOff className="size-7" />
                  <span className="font-mono text-xs">No photos uploaded</span>
                </div>
              )}
            </div>

            {photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {photos.map((path, i) => {
                  const thumbUrl = signed[path];
                  return (
                    <button
                      key={path}
                      type="button"
                      aria-label={`View photo ${i + 1}`}
                      aria-current={i === photoIdx}
                      onClick={() => setPhotoIdx(i)}
                      className={cn(
                        "h-11 w-16 shrink-0 overflow-hidden rounded-[5px] border bg-background transition-all active:scale-95",
                        i === photoIdx
                          ? "border-primary ring-1 ring-primary"
                          : "opacity-75 hover:opacity-100",
                      )}
                    >
                      {thumbUrl ? (
                        <img src={thumbUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <div className="size-full animate-pulse bg-muted" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Price + seller metadata */}
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b pb-3.5">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span
                className={cn(
                  "font-mono text-2xl font-medium tabular-nums",
                  listing.deal_type === "freebie" ? "text-freebie" : "text-foreground",
                )}
              >
                {priceLabel(listing.deal_type, listing.price)}
              </span>
              {listing.deal_type === "rent" && Number(listing.price) > 0 && (
                <span className="font-mono text-xs text-muted-foreground">rent</span>
              )}
              {listing.mrp != null && Number(listing.mrp) > 0 && Number(listing.price) > 0 && (
                <span className="font-mono text-sm text-muted-foreground line-through tabular-nums">
                  {formatINR(listing.mrp)}
                </span>
              )}
              {off != null && (
                <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                  -{off}% MRP
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Posted {formatDistanceToNowStrict(new Date(listing.created_at), { addSuffix: true })}
            </span>
          </div>

          {/* Description */}
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {listing.description}
          </p>

          {/* Seller bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground">{listing.seller_name}</div>
              <div className="font-mono text-xs text-muted-foreground">{listing.seller_batch}</div>
            </div>
            <VerifiedBadge compact />
          </div>

          {/* Owner actions OR two clear WhatsApp actions */}
          {isOwner ? (
            <div className="rounded-lg border bg-background p-3.5 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Manage your listing
              </div>
              <OwnerActions listing={listing} size="sm" afterDelete={() => onOpenChange(false)} />
            </div>
          ) : (
            <div className="rounded-lg border bg-background p-4 space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Pre-written WhatsApp message
              </div>
              <div className="flex flex-wrap gap-2">
                {templates.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={template === t.value}
                    onClick={() => setTemplate(t.value)}
                    className="hw-toggle"
                  >
                    <span className="hw-led" aria-hidden="true" />
                    {t.label}
                  </button>
                ))}
              </div>

              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, 600))}
                rows={3}
                aria-label="WhatsApp message preview"
                className="rounded-[7px] bg-card font-mono text-xs leading-relaxed"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.25fr_1fr]">
                <Button asChild variant="whatsapp" size="default" className="rounded-[7px]">
                  <a
                    href={buildWhatsappLink(listing.whatsapp, message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => logInquiry(uid, { listingId: listing.id }, template)}
                  >
                    <Send className="size-4" /> Send pre-written on WhatsApp
                  </a>
                </Button>
                <Button asChild variant="outline" size="default" className="rounded-[7px]">
                  <a
                    href={`https://wa.me/91${listing.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => logInquiry(uid, { listingId: listing.id }, "availability")}
                  >
                    <MessageCircle className="size-4" /> Open blank chat
                  </a>
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground tabular-nums">
                  <Phone className="size-3" /> {formatPhone(listing.whatsapp)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={copyPhone}
                  className="h-7 rounded-[6px] px-2.5 font-mono text-xs"
                >
                  <Copy className="size-3.5" /> Copy number
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
