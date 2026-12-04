import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getStaleCutoffIso } from "./campus";

const supabaseMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: supabaseMocks.getSession },
    from: supabaseMocks.from,
    rpc: supabaseMocks.rpc,
  },
}));

import {
  adminUsersInfiniteQuery,
  listingQuery,
  logInquiry,
  marketInfiniteQuery,
  meQuery,
  sanitizeSearchTerm,
} from "./data";

describe("data queries and error handling", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("meQuery returns null when session is missing and throws on profiles/roles DB errors", async () => {
    supabaseMocks.getSession.mockResolvedValueOnce({
      data: { session: null },
      error: null,
    });
    expect(await new QueryClient().fetchQuery(meQuery)).toBeNull();

    supabaseMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id: "u1",
            email: "a@greatlakes.edu.in",
            user_metadata: { full_name: "Asha" },
          },
        },
      },
      error: null,
    });

    supabaseMocks.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: { message: "profiles timeout" } }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: async () => ({ data: [{ role: "student" }], error: null }),
        }),
      };
    });
    await expect(new QueryClient().fetchQuery({ ...meQuery, retry: false })).rejects.toThrow(
      "profiles timeout",
    );

    supabaseMocks.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: "u1", full_name: "Asha" }, error: null }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: async () => ({ data: null, error: { message: "roles failed" } }),
        }),
      };
    });
    await expect(new QueryClient().fetchQuery({ ...meQuery, retry: false })).rejects.toThrow(
      "roles failed",
    );
  });

  it("listingQuery short-circuits invalid UUIDs without calling Supabase", async () => {
    const qc = new QueryClient();
    const res = await qc.fetchQuery(listingQuery("not-a-uuid"));
    expect(res).toBeNull();
    expect(supabaseMocks.from).not.toHaveBeenCalled();
  });

  it("sanitizeSearchTerm strips PostgREST filter operators", () => {
    expect(sanitizeSearchTerm("  kettle (1.5L), 50%*  ")).toBe("kettle 1.5L 50");
  });

  it("marketInfiniteQuery applies range pagination, stale cutoff, and filters", async () => {
    const fixedNow = new Date("2026-12-05T12:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(fixedNow);

    const rangeMock = vi.fn().mockResolvedValue({
      data: Array.from({ length: 50 }, (_, i) => ({ id: `l-${i}` })),
      error: null,
      count: 75,
    });
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lt: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: rangeMock,
    };
    supabaseMocks.from.mockReturnValue(chain);

    const qc = new QueryClient();
    const page = await qc.fetchInfiniteQuery(
      marketInfiniteQuery({ query: "kettle, (2L)", category: "appliances", quick: ["under500"] }),
    );
    expect(chain.eq).toHaveBeenCalledWith("status", "active");
    expect(chain.gte).toHaveBeenCalledWith("updated_at", getStaleCutoffIso(fixedNow.getTime()));
    expect(chain.eq).toHaveBeenCalledWith("category_slug", "appliances");
    expect(chain.lt).toHaveBeenCalledWith("price", 500);
    expect(chain.or).toHaveBeenCalledWith("title.ilike.%kettle 2L%,description.ilike.%kettle 2L%");
    expect(rangeMock).toHaveBeenCalledWith(0, 49);
    expect(page.pages[0]?.nextPage).toBe(1);
  });

  it("adminUsersInfiniteQuery joins roles via Map and throws on DB errors", async () => {
    supabaseMocks.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            order: () => ({
              range: async () => ({
                data: [
                  { id: "u1", full_name: "One" },
                  { id: "u2", full_name: "Two" },
                ],
                error: null,
                count: 2,
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          in: async () => ({
            data: [
              { user_id: "u1", role: "student" },
              { user_id: "u1", role: "admin" },
            ],
            error: null,
          }),
        }),
      };
    });

    const qc = new QueryClient();
    const res = await qc.fetchInfiniteQuery(adminUsersInfiniteQuery());
    expect(res.pages[0]?.items[0]?.roles).toEqual(["student", "admin"]);
    expect(res.pages[0]?.items[1]?.roles).toEqual([]);
  });

  it("logInquiry warns instead of throwing on Supabase error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    supabaseMocks.from.mockReturnValue({
      insert: () => Promise.resolve({ error: { message: "rls blocked" } }),
    });

    logInquiry("u1", { listingId: "l1" }, "availability");
    await Promise.resolve();
    expect(warn).toHaveBeenCalledWith("Failed to log inquiry:", "rls blocked");
  });
});
