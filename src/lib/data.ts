import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  getLostFoundCutoffIso,
  getStaleCutoffIso,
  type LostFoundKind,
  type QuickFilter,
  type SortKey,
  type Urgency,
} from "@/lib/campus";

export type Listing = Database["public"]["Tables"]["listings"]["Row"];
export type IsoRequest = Database["public"]["Tables"]["iso_requests"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export interface LostFoundPost {
  id: string;
  user_id: string;
  poster_name: string;
  poster_batch: string;
  kind: LostFoundKind;
  title: string;
  description: string;
  location: string;
  happened_at: string | null;
  whatsapp: string;
  images: string[];
  status: "open" | "resolved" | "removed";
  removed_reason: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LostFoundInsert {
  user_id: string;
  kind: LostFoundKind;
  title: string;
  description?: string;
  location?: string;
  happened_at?: string | null;
  whatsapp: string;
  images?: string[];
}

export interface LostFoundUpdate {
  kind?: LostFoundKind;
  title?: string;
  description?: string;
  location?: string;
  happened_at?: string | null;
  whatsapp?: string;
  images?: string[];
  status?: "open" | "resolved" | "removed";
  removed_reason?: string | null;
}

export interface LostFoundQueryResult<T> {
  data: T | null;
  error: { message: string } | null;
  count?: number | null;
}

export interface LostFoundSelectBuilder {
  eq: (col: string, val: string) => LostFoundSelectBuilder;
  gte: (col: string, val: string) => LostFoundSelectBuilder;
  or: (filters: string) => LostFoundSelectBuilder;
  order: (col: string, opts: { ascending: boolean }) => LostFoundSelectBuilder;
  limit: (n: number) => Promise<LostFoundQueryResult<LostFoundPost[]>>;
  range: (from: number, to: number) => Promise<LostFoundQueryResult<LostFoundPost[]>>;
  then: Promise<LostFoundQueryResult<LostFoundPost[]>>["then"];
}

export interface LostFoundTableClient {
  select: (cols: string, opts?: { count?: "exact" }) => LostFoundSelectBuilder;
  insert: (values: LostFoundInsert) => Promise<LostFoundQueryResult<null>>;
  update: (values: LostFoundUpdate) => {
    eq: (col: string, val: string) => Promise<LostFoundQueryResult<null>>;
  };
  delete: () => {
    eq: (col: string, val: string) => Promise<LostFoundQueryResult<null>>;
  };
}

export const lostFoundFrom = () =>
  supabase.from("lost_found_posts" as "listings") as unknown as LostFoundTableClient;

export interface Me {
  user: { id: string; email: string; googleName: string; avatar: string | null };
  profile: Profile | null;
  roles: AppRole[];
}

export const meQuery = queryOptions({
  queryKey: ["me"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<Me | null> => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError) throw new Error(sessionError.message);
    const user = session?.user;
    if (!user) return null;
    const [profileRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (profileRes.error) throw new Error(profileRes.error.message);
    if (rolesRes.error) throw new Error(rolesRes.error.message);
    const meta = user.user_metadata ?? {};
    return {
      user: {
        id: user.id,
        email: user.email ?? "",
        googleName: (meta["full_name"] as string) ?? (meta["name"] as string) ?? "",
        avatar: (meta["avatar_url"] as string) ?? (meta["picture"] as string) ?? null,
      },
      profile: profileRes.data ?? null,
      roles: (rolesRes.data ?? []).map((r) => r.role),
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
  staleTime: 15 * 60_000,
  queryFn: async () =>
    check(await supabase.from("categories").select("*").order("sort_order").order("name")),
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  staleTime: 5 * 60_000,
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

export const MARKET_PAGE_SIZE = 50;
export const ISO_PAGE_SIZE = 50;
export const LOST_FOUND_PAGE_SIZE = 50;
export const ADMIN_USERS_PAGE_SIZE = 50;

export function sanitizeSearchTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[,()*%\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

export interface MarketQueryParams {
  query?: string;
  category?: string | null;
  quick?: QuickFilter[];
  sort?: SortKey;
}

export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
  nextPage: number | undefined;
}

export const marketInfiniteQuery = (params: MarketQueryParams = {}) => {
  const cleanQuery = sanitizeSearchTerm(params.query ?? "");
  const category = params.category ?? null;
  const quick = [...(params.quick ?? [])].sort();
  const sort = params.sort ?? "newest";

  return infiniteQueryOptions({
    queryKey: ["listings", "market", cleanQuery, category, quick, sort],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<PaginatedResult<Listing>> => {
      const from = pageParam * MARKET_PAGE_SIZE;
      const to = from + MARKET_PAGE_SIZE - 1;
      let req = supabase
        .from("listings")
        .select("*", { count: "exact" })
        .eq("status", "active")
        .gte("updated_at", getStaleCutoffIso());

      if (category) req = req.eq("category_slug", category);
      if (quick.includes("freebies")) req = req.eq("deal_type", "freebie");
      if (quick.includes("rent")) req = req.eq("deal_type", "rent");
      if (quick.includes("under500")) req = req.lt("price", 500);
      if (cleanQuery) {
        req = req.or(`title.ilike.%${cleanQuery}%,description.ilike.%${cleanQuery}%`);
      }

      if (sort === "price_asc") {
        req = req.order("price", { ascending: true }).order("created_at", { ascending: false });
      } else if (sort === "price_desc") {
        req = req.order("price", { ascending: false }).order("created_at", { ascending: false });
      } else {
        req = req.order("created_at", { ascending: false });
      }

      const { data, error, count } = await req.range(from, to);
      if (error) throw new Error(error.message);
      const items = data ?? [];
      return {
        items,
        totalCount: count ?? items.length,
        nextPage: items.length === MARKET_PAGE_SIZE ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["listings", "one", id],
    queryFn: async () => {
      if (!z.uuid().safeParse(id).success) return null;
      const { data, error } = await supabase
        .from("listings")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });

export interface IsoBoardQueryParams {
  query?: string;
  urgency?: Urgency | null;
}

export const isoBoardInfiniteQuery = (params: IsoBoardQueryParams = {}) => {
  const cleanQuery = sanitizeSearchTerm(params.query ?? "");
  const urgency = params.urgency ?? null;

  return infiniteQueryOptions({
    queryKey: ["iso", "board", cleanQuery, urgency],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<PaginatedResult<IsoRequest>> => {
      const from = pageParam * ISO_PAGE_SIZE;
      const to = from + ISO_PAGE_SIZE - 1;
      let req = supabase.from("iso_requests").select("*", { count: "exact" }).eq("status", "open");

      if (urgency) req = req.eq("urgency", urgency);
      if (cleanQuery) {
        req = req.or(`item_name.ilike.%${cleanQuery}%,description.ilike.%${cleanQuery}%`);
      }

      const { data, error, count } = await req
        .order("urgency", { ascending: true })
        .order("created_at", { ascending: false })
        .range(from, to);
      if (error) throw new Error(error.message);
      const items = data ?? [];
      return {
        items,
        totalCount: count ?? items.length,
        nextPage: items.length === ISO_PAGE_SIZE ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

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

export type InquiryLogTemplate =
  "availability" | "negotiate" | "claim_freebie" | "custom" | "help_out" | "copy_phone";

/** Fire-and-forget log of a WhatsApp click / number copy, used by admin analytics. */
export function logInquiry(
  uid: string,
  target: { listingId?: string | undefined; isoId?: string | undefined },
  template: InquiryLogTemplate,
) {
  void supabase
    .from("whatsapp_inquiries")
    .insert({
      user_id: uid,
      listing_id: target.listingId ?? null,
      iso_id: target.isoId ?? null,
      template,
    })
    .then(
      ({ error }) => {
        if (error) console.warn("Failed to log inquiry:", error.message);
      },
      (err: unknown) => {
        console.warn("Failed to log inquiry:", err);
      },
    );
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

export type AdminUserRow = Profile & { roles: AppRole[] };

export const adminUsersInfiniteQuery = (search = "") => {
  const cleanSearch = sanitizeSearchTerm(search);
  return infiniteQueryOptions({
    queryKey: ["admin", "users", cleanSearch],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<PaginatedResult<AdminUserRow>> => {
      const from = pageParam * ADMIN_USERS_PAGE_SIZE;
      const to = from + ADMIN_USERS_PAGE_SIZE - 1;
      let req = supabase.from("profiles").select("*", { count: "exact" });
      if (cleanSearch) {
        req = req.or(
          `full_name.ilike.%${cleanSearch}%,email.ilike.%${cleanSearch}%,batch.ilike.%${cleanSearch}%`,
        );
      }
      const {
        data: profiles,
        error: profilesError,
        count,
      } = await req.order("created_at", { ascending: false }).range(from, to);
      if (profilesError) throw new Error(profilesError.message);
      const p = profiles ?? [];
      if (p.length === 0) {
        return { items: [], totalCount: count ?? 0, nextPage: undefined };
      }
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in(
          "user_id",
          p.map((u) => u.id),
        );
      if (rolesError) throw new Error(rolesError.message);

      const roleMap = new Map<string, AppRole[]>();
      for (const row of roles ?? []) {
        const list = roleMap.get(row.user_id);
        if (list) list.push(row.role);
        else roleMap.set(row.user_id, [row.role]);
      }

      const items = p.map((profile) => ({
        ...profile,
        roles: roleMap.get(profile.id) ?? [],
      }));
      return {
        items,
        totalCount: count ?? items.length,
        nextPage: items.length === ADMIN_USERS_PAGE_SIZE ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export interface LostFoundBoardQueryParams {
  query?: string;
  kind?: LostFoundKind | null;
}

export const lostFoundBoardInfiniteQuery = (params: LostFoundBoardQueryParams = {}) => {
  const cleanQuery = sanitizeSearchTerm(params.query ?? "");
  const kind = params.kind ?? null;

  return infiniteQueryOptions({
    queryKey: ["lost-found", "board", cleanQuery, kind],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<PaginatedResult<LostFoundPost>> => {
      const from = pageParam * LOST_FOUND_PAGE_SIZE;
      const to = from + LOST_FOUND_PAGE_SIZE - 1;
      let req = lostFoundFrom()
        .select("*", { count: "exact" })
        .eq("status", "open")
        .gte("updated_at", getLostFoundCutoffIso());

      if (kind) req = req.eq("kind", kind);
      if (cleanQuery) {
        req = req.or(
          `title.ilike.%${cleanQuery}%,description.ilike.%${cleanQuery}%,location.ilike.%${cleanQuery}%`,
        );
      }

      const { data, error, count } = await req
        .order("updated_at", { ascending: false })
        .range(from, to);
      if (error) throw new Error(error.message);
      const items = (data ?? []) as LostFoundPost[];
      return {
        items,
        totalCount: count ?? items.length,
        nextPage: items.length === LOST_FOUND_PAGE_SIZE ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const myLostFoundQuery = (uid: string) =>
  queryOptions({
    queryKey: ["lost-found", "mine", uid],
    queryFn: async (): Promise<LostFoundPost[]> =>
      check(
        await lostFoundFrom()
          .select("*")
          .eq("user_id", uid)
          .order("created_at", { ascending: false }),
      ) as LostFoundPost[],
  });

export const modLostFoundQuery = queryOptions({
  queryKey: ["lost-found", "moderation"],
  queryFn: async (): Promise<LostFoundPost[]> =>
    check(
      await lostFoundFrom().select("*").order("created_at", { ascending: false }).limit(1000),
    ) as LostFoundPost[],
});

export function prefetchAppShellData(queryClient: QueryClient, uid: string) {
  void Promise.allSettled([
    queryClient.prefetchQuery(categoriesQuery),
    queryClient.prefetchQuery(settingsQuery),
    queryClient.prefetchInfiniteQuery(marketInfiniteQuery()),
    queryClient.prefetchInfiniteQuery(isoBoardInfiniteQuery()),
    queryClient.prefetchInfiniteQuery(lostFoundBoardInfiniteQuery()),
    queryClient.prefetchQuery(myListingsQuery(uid)),
    queryClient.prefetchQuery(myIsoQuery(uid)),
    queryClient.prefetchQuery(myLostFoundQuery(uid)),
  ]);
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return "Something went wrong";
}
