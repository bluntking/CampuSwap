import { useEffect, useId, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { formatINR, isListingStale, resolvePrice } from "@/lib/campus";
import { errorMessage, type Listing } from "@/lib/data";
import { removeListingPhotos } from "@/lib/images";

export function useListingMutations() {
  const qc = useQueryClient();
  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "sold" }) => {
      const { error } = await supabase.from("listings").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      return status;
    },
    onSuccess: (status) => {
      toast.success(status === "sold" ? "Marked as sold 🎉" : "Listing is active again");
      qc.invalidateQueries({ queryKey: ["listings"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const relist = useMutation({
    mutationFn: async ({ id, price }: { id: string; price: number }) => {
      const { error } = await supabase
        .from("listings")
        .update({ price, status: "active" })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Listing relisted for 14 more days");
      qc.invalidateQueries({ queryKey: ["listings"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: async (l: Listing) => {
      const { error } = await supabase.from("listings").delete().eq("id", l.id);
      if (error) throw new Error(error.message);
      await removeListingPhotos(l.images);
    },
    onSuccess: () => {
      toast.success("Listing deleted");
      qc.invalidateQueries({ queryKey: ["listings"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return { setStatus, relist, remove };
}

function RelistDialog({
  listing,
  open,
  onOpenChange,
  onSubmit,
  isPending,
}: {
  listing: Listing;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (price: number) => void;
  isPending: boolean;
}) {
  const inputId = useId();
  const isFreebie = listing.deal_type === "freebie";
  const [priceInput, setPriceInput] = useState(() => String(listing.price));

  useEffect(() => {
    if (open) setPriceInput(String(listing.price));
  }, [open, listing.price]);

  const trimmed = priceInput.trim();
  const parsed = trimmed === "" ? Number.NaN : Number(trimmed);
  const isValid = isFreebie || (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1_000_000);
  const nextPrice = isFreebie ? 0 : isValid ? resolvePrice(listing.deal_type, parsed) : 0;
  const currentPrice = Number(listing.price);
  const priceDiff = nextPrice - currentPrice;
  const dropPercent =
    !isFreebie && isValid && currentPrice > 0 && nextPrice < currentPrice
      ? Math.round(((currentPrice - nextPrice) / currentPrice) * 100)
      : null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValid || isPending) return;
    onSubmit(nextPrice);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-xl border bg-card p-6 text-card-foreground">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal tracking-normal">
            Relist item
          </DialogTitle>
          <DialogDescription>
            {isFreebie
              ? "This freebie was hidden after 14 days. Confirm below to put it back on the campus marketplace at ₹0 for 14 more days."
              : "Not selling after 14 days? Try lowering the price to attract more buyers on campus."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isFreebie ? (
            <div className="rounded-lg border border-border bg-muted/50 px-3.5 py-2.5 text-sm">
              <p className="font-medium text-foreground">{listing.title}</p>
              <p className="mt-0.5 font-mono text-xs text-freebie">Freebie · ₹0</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={inputId}>New price (₹)</Label>
                <span className="font-mono text-xs text-muted-foreground">
                  Current: {formatINR(currentPrice)}
                </span>
              </div>
              <Input
                id={inputId}
                type="number"
                min={0}
                max={1_000_000}
                step="any"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                disabled={isPending}
                autoFocus
              />
              {!isValid ? (
                <p className="text-xs text-destructive">
                  Enter a valid price between ₹0 and ₹10,00,000.
                </p>
              ) : dropPercent !== null ? (
                <p className="rounded-lg border border-freebie/30 bg-freebie-soft px-3 py-2 text-xs font-medium text-freebie">
                  Price drop: −{formatINR(currentPrice - nextPrice)} ({dropPercent}% lower than{" "}
                  {formatINR(currentPrice)}){nextPrice === 0 ? " · Will appear as Free" : ""}
                </p>
              ) : priceDiff > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Price increased by +{formatINR(priceDiff)} from {formatINR(currentPrice)}.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Keeping your current price ({formatINR(currentPrice)}).
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !isValid}>
              <RotateCcw /> {isPending ? "Relisting…" : "Relist item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteConfirm({
  onConfirm,
  label = "Delete",
  title = "Delete this post?",
  size = "sm",
}: {
  onConfirm: () => void;
  label?: string;
  title?: string;
  size?: "sm" | "default" | "lg";
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size={size}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 /> {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            It disappears from CampuSwap immediately and your contact details stop being shown. This
            can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function OwnerActions({
  listing,
  size = "sm",
  afterDelete,
}: {
  listing: Listing;
  size?: "sm" | "lg";
  afterDelete?: (() => void) | undefined;
}) {
  const navigate = useNavigate();
  const { setStatus, relist, remove } = useListingMutations();
  const [relistOpen, setRelistOpen] = useState(false);
  const stale = isListingStale(listing);

  if (listing.status === "removed") {
    return (
      <div className="flex flex-wrap gap-2">
        <p className="w-full text-xs text-destructive">
          Removed by a moderator{listing.removed_reason ? `: ${listing.removed_reason}` : ""}.
        </p>
        <DeleteConfirm
          size={size}
          onConfirm={() => remove.mutate(listing, { onSuccess: () => afterDelete?.() })}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {stale && (
        <>
          <Button
            variant="default"
            size={size}
            disabled={relist.isPending}
            onClick={() => setRelistOpen(true)}
          >
            <RotateCcw /> Relist item
          </Button>
          <RelistDialog
            listing={listing}
            open={relistOpen}
            onOpenChange={setRelistOpen}
            isPending={relist.isPending}
            onSubmit={(price) =>
              relist.mutate({ id: listing.id, price }, { onSuccess: () => setRelistOpen(false) })
            }
          />
        </>
      )}
      {listing.status === "active" ? (
        <Button
          variant={stale ? "outline" : "teal"}
          size={size}
          disabled={setStatus.isPending}
          onClick={() => setStatus.mutate({ id: listing.id, status: "sold" })}
        >
          <CheckCircle2 /> Mark as sold
        </Button>
      ) : (
        <Button
          variant="outline"
          size={size}
          disabled={setStatus.isPending}
          onClick={() => setStatus.mutate({ id: listing.id, status: "active" })}
        >
          <RotateCcw /> Relist
        </Button>
      )}
      <Button
        variant="outline"
        size={size}
        onClick={() => navigate({ to: "/sell", search: { edit: listing.id } })}
      >
        <Pencil /> Edit
      </Button>
      <DeleteConfirm
        size={size}
        onConfirm={() => remove.mutate(listing, { onSuccess: () => afterDelete?.() })}
      />
    </div>
  );
}
