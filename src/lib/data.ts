import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Listing = Database["public"]["Tables"]["listings"]["Row"];
export type IsoRequest = Database["public"]["Tables"]["iso_requests"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export interface Me {
  user: { id: string; email: string; googleName: string; avatar: string | null };
  profile: Profile | null;
  roles: AppRole[];
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  staleTime: 60_000,
  queryFn: async (): Promise<Me | null> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    const meta = user.user_metadata ?? {};
    return {
      user: {
        id: user.id,
        email: user.email ?? "",
        googleName: (meta["full_name"] as string) ?? (meta["name"] as string) ?? "",
        avatar: (meta["avatar_url"] as string) ?? (meta["picture"] as string) ?? null,
      },
      profile: profile ?? null,
      roles: (roles ?? []).map((r) => r.role),
    };
  },
});

export const isStaff = (me: Me | null | undefined) =>
  !!me?.roles.some((r) => r === "moderator" || r === "admin");
export const isAdmin = (me: Me | null | undefined) => !!me?.roles.includes("admin");

function check<T>(res: { data: T[] | null; error: { message: string } | null }): T[] {
  if (res.error) throw new Error(res.error.message);
  return res.data ?? [];
}

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  staleTime: 5 * 60_000,
  queryFn: async () =>
    check(await supabase.from("categories").select("*").order("sort_order").order("name")),
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  staleTime: 60_000,
  queryFn: async () => {
    const rows = check(await supabase.from("app_settings").select("*"));
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    return {
      campus_notice: map["campus_notice"] ?? "",
      posting_paused: map["posting_paused"] ?? "false",
    };
  },
});

export const marketQuery = queryOptions({
  queryKey: ["listings", "market"],
  queryFn: async () =>
    check(
      await supabase
        .from("listings")
        .select("*")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1000),
    ),
});

export const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["listings", "one", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const isoBoardQuery = queryOptions({
  queryKey: ["iso", "board"],
  queryFn: async () =>
    check(
      await supabase
        .from("iso_requests")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(500),
    ),
});

export const myListingsQuery = (uid: string) =>
  queryOptions({
    queryKey: ["listings", "mine", uid],
    queryFn: async () =>
      check(
        await supabase
          .from("listings")
          .select("*")
          .eq("user_id", uid)
          .order("created_at", { ascending: false }),
      ),
  });

export const myIsoQuery = (uid: string) =>
  queryOptions({
    queryKey: ["iso", "mine", uid],
    queryFn: async () =>
      check(
        await supabase
          .from("iso_requests")
          .select("*")
          .eq("user_id", uid)
          .order("created_at", { ascending: false }),
      ),
  });

export const savedQuery = (uid: string) =>
  queryOptions({
    queryKey: ["saved", uid],
    queryFn: async () =>
      check(
        await supabase
          .from("saved_items")
          .select("id, listing_id, iso_id, created_at, listing:listings(*), iso:iso_requests(*)")
          .eq("user_id", uid)
          .order("created_at", { ascending: false }),
      ),
  });

export function useSavedIds(uid: string | undefined) {
  const q = useQuery({ ...savedQuery(uid ?? ""), enabled: !!uid });
  const listings = new Set<string>();
  const isos = new Set<string>();
  for (const s of q.data ?? []) {
    if (s.listing_id) listings.add(s.listing_id);
    if (s.iso_id) isos.add(s.iso_id);
  }
  return { listings, isos, isLoading: q.isLoading };
}

export function useToggleSave(uid: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      listingId?: string | undefined;
      isoId?: string | undefined;
      saved: boolean;
    }) => {
      if (args.saved) {
        let q = supabase.from("saved_items").delete().eq("user_id", uid);
        q = args.listingId ? q.eq("listing_id", args.listingId) : q.eq("iso_id", args.isoId!);
        const { error } = await q;
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from("saved_items")
          .insert({ user_id: uid, listing_id: args.listingId ?? null, iso_id: args.isoId ?? null });
        if (error && !error.message.includes("duplicate")) throw new Error(error.message);
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["saved", uid] }),
  });
}

export type InquiryLogTemplate =
  "availability" | "negotiate" | "claim_freebie" | "custom" | "help_out" | "copy_phone";

/** Fire-and-forget log of a WhatsApp click / number copy, used by admin analytics. */
export function logInquiry(
  uid: string,
  target: { listingId?: string | undefined; isoId?: string | undefined },
  template: InquiryLogTemplate,
) {
  void supabase.from("whatsapp_inquiries").insert({
    user_id: uid,
    listing_id: target.listingId ?? null,
    iso_id: target.isoId ?? null,
    template,
  });
}

export const modListingsQuery = queryOptions({
  queryKey: ["listings", "moderation"],
  queryFn: async () =>
    check(
      await supabase
        .from("listings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
    ),
});

export const modIsoQuery = queryOptions({
  queryKey: ["iso", "moderation"],
  queryFn: async () =>
    check(
      await supabase
        .from("iso_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
    ),
});

export interface Analytics {
  total_listings: number;
  active_listings: number;
  sold_listings: number;
  removed_listings: number;
  avg_hours_to_sell: number | null;
  iso_total: number;
  iso_open: number;
  iso_fulfilled: number;
  whatsapp_clicks: number;
  phone_copies: number;
  stale_listings: number;
  members: number;
  by_category: { name: string; total: number; sold: number }[];
}

export const analyticsQuery = queryOptions({
  queryKey: ["admin", "analytics"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_analytics");
    if (error) throw new Error(error.message);
    return data as unknown as Analytics;
  },
});

export const adminUsersQuery = queryOptions({
  queryKey: ["admin", "users"],
  queryFn: async () => {
    const [profiles, roles] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const p = check(profiles);
    const r = check(roles);
    return p.map((profile) => ({
      ...profile,
      roles: r.filter((x) => x.user_id === profile.id).map((x) => x.role),
    }));
  },
});

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return "Something went wrong";
}
