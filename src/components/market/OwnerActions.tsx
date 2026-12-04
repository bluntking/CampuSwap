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
import { supabase } from "@/integrations/supabase/client";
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
  const remove = useMutation({
    mutationFn: async (l: Listing) => {
      const { error } = await supabase.from("listings").delete().eq("id", l.id);
      if (error) throw new Error(error.message);
      await removeListingPhotos(l.images);
    },
    onSuccess: () => {
      toast.success("Listing deleted");
      qc.invalidateQueries({ queryKey: ["listings"] });
      qc.invalidateQueries({ queryKey: ["saved"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return { setStatus, remove };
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
  const { setStatus, remove } = useListingMutations();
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
      {listing.status === "active" ? (
        <Button
          variant="teal"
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
