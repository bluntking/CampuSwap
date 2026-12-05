import { format, formatDistanceToNowStrict } from "date-fns";
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { LostFoundPost } from "@/lib/data";
import { isLostFoundExpired } from "@/lib/campus";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, VerifiedBadge } from "@/components/app/Badges";
import { ContactDialog } from "@/components/market/ContactDialog";
import { cn } from "@/lib/utils";

export function LostFoundCard({
  post,
  imageUrls,
  uid,
  senderName,
  index = 0,
  onResolve,
  onReopen,
  onRepost,
  onDelete,
}: {
  post: LostFoundPost;
  imageUrls: Record<string, string>;
  uid: string;
  senderName: string;
  index?: number;
  onResolve?: () => void;
  onReopen?: () => void;
  onRepost?: () => void;
  onDelete?: () => void;
}) {
  const mine = post.user_id === uid;
  const expired = isLostFoundExpired(post);
  const coverPath = post.images[0];
  const coverUrl = coverPath ? imageUrls[coverPath] : undefined;

  return (
    <article
      className={cn(
        "relative flex flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4 transition-colors animate-[tilePop_120ms_cubic-bezier(0.23,1,0.32,1)_both]",
        post.kind === "lost" ? "border-urgent/40" : "border-border",
      )}
      style={{ animationDelay: `${Math.min(index, 4) * 12}ms` }}
    >
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-0.5",
          post.kind === "lost" ? "bg-urgent" : "bg-emerald-500",
        )}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant={post.kind === "lost" ? "destructive" : "default"}
            className={cn(
              "font-mono text-[10px] uppercase tracking-wider",
              post.kind === "found" &&
                "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
            )}
          >
            {post.kind === "lost" ? "Lost" : "Found"}
          </Badge>
          {expired && (
            <Badge
              variant="outline"
              className="gap-1 border-amber-500/40 text-amber-600 dark:text-amber-400"
            >
              <Clock className="size-3" /> Expired (7d)
            </Badge>
          )}
          {post.status !== "open" && <StatusBadge status={post.status} />}
        </div>
        {post.images.length > 1 && (
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {post.images.length} photos
          </span>
        )}
      </div>

      {coverPath && (
        <div className="overflow-hidden rounded-lg border border-border bg-muted aspect-[16/10]">
          {coverUrl ? (
            <img src={coverUrl} alt={post.title} className="size-full object-cover" />
          ) : (
            <div className="size-full animate-pulse bg-muted" />
          )}
        </div>
      )}

      <div>
        <h3 className="font-display text-xl font-normal leading-snug tracking-normal text-foreground">
          {post.title}
        </h3>
        {(post.location || post.happened_at) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {post.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0 text-primary" />
                {post.location}
              </span>
            )}
            {post.happened_at && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                <Calendar className="size-3 shrink-0" />
                {format(new Date(`${post.happened_at}T00:00:00`), "d MMM yyyy")}
              </span>
            )}
          </div>
        )}
      </div>

      {post.description && (
        <p className="line-clamp-3 text-sm text-muted-foreground">{post.description}</p>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-foreground">{post.poster_name}</div>
          <div className="truncate font-mono text-[11px] tabular-nums text-muted-foreground">
            {post.poster_batch} ·{" "}
            {formatDistanceToNowStrict(new Date(post.updated_at), { addSuffix: true })}
          </div>
        </div>
        <VerifiedBadge compact />
      </div>

      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {mine ? (
          <>
            {expired && onRepost && (
              <Button size="sm" variant="default" className="flex-1" onClick={onRepost}>
                <RotateCcw /> Repost (7d)
              </Button>
            )}
            {post.status === "open" ? (
              <Button
                size="sm"
                variant={expired ? "outline" : "default"}
                className="flex-1"
                onClick={onResolve}
              >
                <CheckCircle2 /> {post.kind === "lost" ? "Found it" : "Returned"}
              </Button>
            ) : (
              post.status === "resolved" &&
              onReopen && (
                <Button size="sm" variant="outline" className="flex-1" onClick={onReopen}>
                  <RotateCcw /> Reopen
                </Button>
              )
            )}
            {onDelete && (
              <Button size="sm" variant="ghost" onClick={onDelete} aria-label="Delete post">
                <Trash2 className="text-destructive" />
              </Button>
            )}
          </>
        ) : (
          <ContactDialog
            uid={uid}
            senderName={senderName}
            lostFound={post}
            trigger={
              <Button variant="whatsapp" size="default" className="w-full rounded-[7px]">
                <MessageCircle /> {post.kind === "lost" ? "I found this" : "Claim / Message"}
              </Button>
            }
          />
        )}
      </div>
    </article>
  );
}
