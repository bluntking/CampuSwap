import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Ban, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DealBadge, StatusBadge, UrgencyBadge } from "@/components/app/Badges";
import { EmptyState } from "@/components/app/EmptyState";
import { DeleteConfirm } from "@/components/market/OwnerActions";
import {
  errorMessage,
  isStaff,
  lostFoundFrom,
  meQuery,
  modIsoQuery,
  modListingsQuery,
  modLostFoundQuery,
} from "@/lib/data";
import { formatINR, formatPhone, priceLabel } from "@/lib/campus";
import { removeListingPhotos } from "@/lib/images";

export const Route = createFileRoute("/_authenticated/_app/moderation")({
  head: () => ({
    meta: [
      { title: "Moderation — CampuSwap" },
      { name: "description", content: "Student Council moderation queue for CampuSwap." },
      { property: "og:title", content: "Moderation — CampuSwap" },
      { property: "og:description", content: "Review and remove inappropriate posts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!isStaff(me)) throw redirect({ to: "/market" });
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(modListingsQuery),
      context.queryClient.ensureQueryData(modIsoQuery),
      context.queryClient.ensureQueryData(modLostFoundQuery),
    ]),
  component: Moderation,
});

function Moderation() {
  const qc = useQueryClient();
  const { data: listings } = useSuspenseQuery(modListingsQuery);
  const { data: isos } = useSuspenseQuery(modIsoQuery);
  const { data: lostFound } = useSuspenseQuery(modLostFoundQuery);
  const [q, setQ] = useState("");
  const [removeTarget, setRemoveTarget] = useState<{ id: string; title: string } | null>(null);
  const [removeReason, setRemoveReason] = useState("Violates CampuSwap guidelines");
  const s = q.trim().toLowerCase();
  const fl = useMemo(
    () =>
      listings.filter(
        (l) => !s || `${l.title} ${l.description} ${l.seller_name}`.toLowerCase().includes(s),
      ),
    [listings, s],
  );
  const fi = useMemo(
    () =>
      isos.filter(
        (r) =>
          !s || `${r.item_name} ${r.description} ${r.requester_name}`.toLowerCase().includes(s),
      ),
    [isos, s],
  );
  const flf = useMemo(
    () =>
      lostFound.filter(
        (p) =>
          !s ||
          `${p.title} ${p.description} ${p.location} ${p.poster_name}`.toLowerCase().includes(s),
      ),
    [lostFound, s],
  );

  const moderate = useMutation({
    mutationFn: async (a: {
      table: "listings" | "iso_requests" | "lost_found_posts";
      id: string;
      action: "remove" | "restore" | "delete";
      reason?: string;
      images?: string[];
    }) => {
      if (a.action === "delete") {
        if (a.table === "lost_found_posts") {
          const { error } = await lostFoundFrom().delete().eq("id", a.id);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase.from(a.table).delete().eq("id", a.id);
          if (error) throw new Error(error.message);
        }
        if (a.images?.length) await removeListingPhotos(a.images);
        return;
      }
      if (a.table === "listings") {
        const reason =
          a.action === "remove" ? a.reason?.trim() || "Violates CampuSwap guidelines" : null;
        const { error } = await supabase
          .from("listings")
          .update({ status: a.action === "remove" ? "removed" : "active", removed_reason: reason })
          .eq("id", a.id);
        if (error) throw new Error(error.message);
      } else if (a.table === "lost_found_posts") {
        const { error } = await lostFoundFrom()
          .update({ status: a.action === "remove" ? "removed" : "open" })
          .eq("id", a.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from("iso_requests")
          .update({ status: a.action === "remove" ? "removed" : "open" })
          .eq("id", a.id);
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: (_d, a) => {
      toast.success(
        a.action === "remove"
          ? "Post removed from CampuSwap"
          : a.action === "restore"
            ? "Post restored"
            : "Post deleted",
      );
      if (a.action === "remove") setRemoveTarget(null);
      qc.invalidateQueries({ queryKey: ["listings"] });
      qc.invalidateQueries({ queryKey: ["iso"] });
      qc.invalidateQueries({ queryKey: ["lost-found"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
            Student Council Queue
          </span>
          <h1 className="mt-2 flex items-center gap-2.5 font-display text-3xl font-normal leading-snug tracking-normal sm:text-4xl">
            <ShieldCheck className="size-7 text-primary" /> Moderation
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Remove spam, prohibited items or inappropriate content. Removed posts are hidden from
            everyone but the owner.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search posts or people"
            className="pl-9"
          />
        </div>
      </div>
      <Tabs defaultValue="listings">
        <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-lg border border-border bg-muted p-1">
          <TabsTrigger value="listings" className="rounded-md px-4 font-mono text-xs tabular-nums">
            Listings ({listings.length})
          </TabsTrigger>
          <TabsTrigger value="iso" className="rounded-md px-4 font-mono text-xs tabular-nums">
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
          {fl.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="All clear" description="No listings to review." />
          ) : (
            fl.map((l) => (
              <div
                key={l.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <DealBadge deal={l.deal_type} />
                    <StatusBadge status={l.status} />
                  </div>
                  <Link
                    to="/listing/$id"
                    params={{ id: l.id }}
                    className="mt-1.5 block truncate font-display text-xl font-normal leading-snug hover:underline"
                  >
                    {l.title}
                  </Link>
                  <p className="line-clamp-1 text-sm text-muted-foreground">
                    {l.description || "No description"}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                    {priceLabel(l.deal_type, l.price)} · {l.seller_name} ({l.seller_batch}) ·{" "}
                    {formatPhone(l.whatsapp)} · {format(new Date(l.created_at), "d MMM yyyy")}
                  </p>
                  {l.removed_reason && (
                    <p className="mt-1 text-xs text-destructive">Reason: {l.removed_reason}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {l.status === "removed" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({ table: "listings", id: l.id, action: "restore" })
                      }
                    >
                      <RotateCcw /> Restore
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={moderate.isPending}
                      onClick={() => {
                        setRemoveReason("Violates CampuSwap guidelines");
                        setRemoveTarget({ id: l.id, title: l.title });
                      }}
                    >
                      <Ban /> Remove
                    </Button>
                  )}
                  <DeleteConfirm
                    label="Delete"
                    onConfirm={() =>
                      moderate.mutate({
                        table: "listings",
                        id: l.id,
                        action: "delete",
                        images: l.images,
                      })
                    }
                  />
                </div>
              </div>
            ))
          )}
        </TabsContent>
        <TabsContent value="iso" className="mt-5 space-y-2.5">
          {fi.length === 0 ? (
            <EmptyState
              tone="amber"
              icon={ShieldCheck}
              title="All clear"
              description="No requests to review."
            />
          ) : (
            fi.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <UrgencyBadge urgency={r.urgency} />
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1.5 truncate font-display text-xl font-normal leading-snug">
                    {r.item_name}
                  </p>
                  <p className="line-clamp-1 text-sm text-muted-foreground">
                    {r.description || "No description"}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                    Budget {r.max_budget != null ? formatINR(r.max_budget) : "—"} ·{" "}
                    {r.requester_name} ({r.requester_batch}) ·{" "}
                    {format(new Date(r.created_at), "d MMM yyyy")}
                  </p>
                </div>
                <div className="flex gap-2">
                  {r.status === "removed" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({ table: "iso_requests", id: r.id, action: "restore" })
                      }
                    >
                      <RotateCcw /> Restore
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({ table: "iso_requests", id: r.id, action: "remove" })
                      }
                    >
                      <Ban /> Remove
                    </Button>
                  )}
                  <DeleteConfirm
                    label="Delete"
                    onConfirm={() =>
                      moderate.mutate({ table: "iso_requests", id: r.id, action: "delete" })
                    }
                  />
                </div>
              </div>
            ))
          )}
        </TabsContent>
        <TabsContent value="lost-found" className="mt-5 space-y-2.5">
          {flf.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="All clear"
              description="No Lost & Found posts to review."
            />
          ) : (
            flf.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {p.kind}
                    </span>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1.5 truncate font-display text-xl font-normal leading-snug">
                    {p.title}
                  </p>
                  <p className="line-clamp-1 text-sm text-muted-foreground">
                    {p.description || p.location || "No details"}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                    {p.poster_name} ({p.poster_batch}) · {formatPhone(p.whatsapp)} ·{" "}
                    {format(new Date(p.created_at), "d MMM yyyy")}
                  </p>
                </div>
                <div className="flex gap-2">
                  {p.status === "removed" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({ table: "lost_found_posts", id: p.id, action: "restore" })
                      }
                    >
                      <RotateCcw /> Restore
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({ table: "lost_found_posts", id: p.id, action: "remove" })
                      }
                    >
                      <Ban /> Remove
                    </Button>
                  )}
                  <DeleteConfirm
                    label="Delete"
                    onConfirm={() =>
                      moderate.mutate({
                        table: "lost_found_posts",
                        id: p.id,
                        action: "delete",
                        images: p.images,
                      })
                    }
                  />
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={removeTarget !== null} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove listing</DialogTitle>
            <DialogDescription>
              Provide a reason for removing{" "}
              <span className="font-semibold text-foreground">{removeTarget?.title}</span> (shown to
              the seller).
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!removeTarget) return;
              moderate.mutate({
                table: "listings",
                id: removeTarget.id,
                action: "remove",
                reason: removeReason,
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="mod-reason">Reason</Label>
              <Input
                id="mod-reason"
                value={removeReason}
                maxLength={200}
                onChange={(e) => setRemoveReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRemoveTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={moderate.isPending}>
                Remove post
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
