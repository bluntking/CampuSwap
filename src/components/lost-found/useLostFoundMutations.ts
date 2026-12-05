import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage, lostFoundFrom } from "@/lib/data";
import { removeListingPhotos } from "@/lib/images";

export function useLostFoundMutations() {
  const qc = useQueryClient();

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "open" | "resolved" }) => {
      const { error } = await lostFoundFrom().update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      return status;
    },
    onSuccess: (s) => {
      toast.success(s === "resolved" ? "Marked as resolved" : "Post reopened");
      qc.invalidateQueries({ queryKey: ["lost-found"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const repost = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await lostFoundFrom().update({ status: "open" }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Reposted for 7 more days");
      qc.invalidateQueries({ queryKey: ["lost-found"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async ({ id, images }: { id: string; images?: string[] }) => {
      const { error } = await lostFoundFrom().delete().eq("id", id);
      if (error) throw new Error(error.message);
      if (images?.length) await removeListingPhotos(images);
    },
    onSuccess: () => {
      toast.success("Lost & Found post deleted");
      qc.invalidateQueries({ queryKey: ["lost-found"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return { setStatus, repost, remove };
}
