import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/data";

export function useIsoMutations() {
  const qc = useQueryClient();
  const setStatus = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "open" | "fulfilled" | "cancelled";
    }) => {
      const { error } = await supabase.from("iso_requests").update({ status }).eq("id", id);
      if (error) throw new Error(error.message);
      return status;
    },
    onSuccess: (s) => {
      toast.success(
        s === "fulfilled"
          ? "Marked fulfilled 🎉"
          : s === "cancelled"
            ? "Request cancelled"
            : "Request reopened",
      );
      qc.invalidateQueries({ queryKey: ["iso"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("iso_requests").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Request deleted");
      qc.invalidateQueries({ queryKey: ["iso"] });
      qc.invalidateQueries({ queryKey: ["saved"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return { setStatus, remove };
}
