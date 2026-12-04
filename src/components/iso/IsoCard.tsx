import { formatDistanceToNowStrict } from "date-fns";
import { CheckCircle2, HandHeart, Search, Trash2, XCircle } from "lucide-react";
import type { IsoRequest } from "@/lib/data";
import { formatINR } from "@/lib/campus";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, UrgencyBadge, VerifiedBadge } from "@/components/app/Badges";
import { ContactDialog } from "@/components/market/ContactDialog";
import { cn } from "@/lib/utils";

export function IsoCard({
  iso,
  categoryName,
  uid,
  senderName,
  index = 0,
  onStatus,
  onDelete,
}: {
  iso: IsoRequest;
  categoryName: string;
  uid: string;
  senderName: string;
  index?: number;
  onStatus?: (status: "fulfilled" | "cancelled" | "open") => void;
  onDelete?: () => void;
}) {
  const mine = iso.user_id === uid;
  const urgent = iso.urgency === "urgent_today";
  return (
    <article
      className={cn(
        "relative flex flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4 transition-colors animate-[tilePop_120ms_cubic-bezier(0.23,1,0.32,1)_both]",
        urgent ? "border-urgent/50" : "border-border",
      )}
      style={{ animationDelay: `${Math.min(index, 4) * 12}ms` }}
    >
      <div
        className={cn("absolute inset-x-0 top-0 h-0.5", urgent ? "bg-urgent" : "bg-primary/60")}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="iso">
            <Search /> ISO
          </Badge>
          <UrgencyBadge urgency={iso.urgency} />
          {iso.status !== "open" && <StatusBadge status={iso.status} />}
        </div>
      </div>
      <div>
        <h3 className="font-display text-xl font-normal leading-snug tracking-normal text-foreground">
          {iso.item_name}
        </h3>
        <div className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {categoryName}
        </div>
      </div>
      {iso.description && (
        <p className="line-clamp-3 text-sm text-muted-foreground">{iso.description}</p>
      )}
      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/60 px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">Max budget</span>
        <span className="font-mono text-base font-medium tabular-nums text-foreground">
          {iso.max_budget != null ? formatINR(iso.max_budget) : "Open to offers"}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-foreground">{iso.requester_name}</div>
          <div className="truncate font-mono text-[11px] tabular-nums text-muted-foreground">
            {iso.requester_batch} ·{" "}
            {formatDistanceToNowStrict(new Date(iso.created_at), { addSuffix: true })}
          </div>
        </div>
        <VerifiedBadge compact />
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {mine ? (
          <>
            {iso.status === "open" ? (
              <>
                <Button
                  size="sm"
                  variant="default"
                  className="flex-1"
                  onClick={() => onStatus?.("fulfilled")}
                >
                  <CheckCircle2 /> Mark fulfilled
                </Button>
                <Button size="sm" variant="outline" onClick={() => onStatus?.("cancelled")}>
                  <XCircle /> Cancel
                </Button>
              </>
            ) : (
              iso.status !== "removed" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => onStatus?.("open")}
                >
                  Reopen request
                </Button>
              )
            )}
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={onDelete}
              aria-label="Delete request"
            >
              <Trash2 />
            </Button>
          </>
        ) : iso.status === "open" ? (
          <ContactDialog
            uid={uid}
            senderName={senderName}
            iso={iso}
            trigger={
              <Button size="sm" variant="whatsapp" className="w-full">
                <HandHeart /> Help Out on WhatsApp
              </Button>
            }
          />
        ) : null}
      </div>
    </article>
  );
}
