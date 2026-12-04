import { Bookmark } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { errorMessage, useToggleSave } from "@/lib/data";

export function SaveButton({
  uid,
  saved,
  listingId,
  isoId,
  className,
}: {
  uid: string;
  saved: boolean;
  listingId?: string | undefined;
  isoId?: string | undefined;
  className?: string | undefined;
}) {
  const toggle = useToggleSave(uid);
  return (
    <button
      type="button"
      aria-label={saved ? "Remove from saved" : "Save for later"}
      aria-pressed={saved}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle.mutate(
          { listingId, isoId, saved },
          {
            onSuccess: () => toast.success(saved ? "Removed from saved" : "Saved for later"),
            onError: (err) => toast.error(errorMessage(err)),
          },
        );
      }}
      className={cn(
        "flex size-9 items-center justify-center rounded-full bg-card/90 text-foreground shadow-card backdrop-blur transition-transform hover:scale-105",
        className,
      )}
    >
      <Bookmark
        key={String(saved)}
        className={cn("size-4 animate-pop", saved && "fill-teal text-teal")}
      />
    </button>
  );
}
