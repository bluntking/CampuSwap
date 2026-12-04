import { QueryClient } from "@tanstack/react-query";
import { createRouter, isRedirect, rootRouteId } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: authMocks.getSession },
    from: authMocks.from,
  },
}));

import { routeTree } from "@/routeTree.gen";
import { Route as AuthenticatedRoute } from "@/routes/_authenticated/route";
import { Route as AppRoute } from "@/routes/_authenticated/_app/route";
import { Route as OnboardingRoute } from "@/routes/_authenticated/onboarding";
import { Route as AdminRoute } from "@/routes/_authenticated/_app/admin";
import { Route as ModerationRoute } from "@/routes/_authenticated/_app/moderation";
import type { Me } from "@/lib/data";

function makeMe(overrides: Partial<Me> = {}): Me {
  return {
    user: {
      id: "u1",
      email: "student@greatlakes.edu.in",
      googleName: "Student",
      avatar: null,
    },
    profile: {
      id: "u1",
      email: "student@greatlakes.edu.in",
      full_name: "Student",
      batch: "PGDM 2026–28",
      whatsapp: "9876543210",
      avatar_url: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    roles: ["student"],
    ...overrides,
  };
}

async function catchRedirect(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
    return undefined;
  } catch (err) {
    if (isRedirect(err)) return err.options.to;
    throw err;
  }
}

describe("App routing and auth guards", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("matches all core app routes instead of falling back to root", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of [
      "/",
      "/access-denied",
      "/onboarding",
      "/market",
      "/sell",
      "/my-listings",
      "/wishboard",
      "/profile",
      "/admin",
      "/moderation",
      "/listing/11111111-1111-4111-8111-111111111111",
    ]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("/_authenticated redirects to / when unauthenticated and allows valid user", async () => {
    const beforeLoad = AuthenticatedRoute.options.beforeLoad!;

    authMocks.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    const redir = await catchRedirect(() =>
      beforeLoad({ context: { queryClient: new QueryClient() } } as never),
    );
    expect(redir).toBe("/");

    const qcAuthed = new QueryClient();
    const me = makeMe();
    qcAuthed.setQueryData(["me"], me);
    const ctx = await beforeLoad({ context: { queryClient: qcAuthed } } as never);
    expect(ctx).toEqual({ user: me.user });
  });

  it("/_authenticated/_app enforces session, campus email, and completed profile", async () => {
    const beforeLoad = AppRoute.options.beforeLoad!;

    const qcNull = new QueryClient();
    qcNull.setQueryData(["me"], null);
    expect(
      await catchRedirect(() => beforeLoad({ context: { queryClient: qcNull } } as never)),
    ).toBe("/");

    const qcGmail = new QueryClient();
    qcGmail.setQueryData(
      ["me"],
      makeMe({ user: { id: "u1", email: "user@gmail.com", googleName: "U", avatar: null } }),
    );
    expect(
      await catchRedirect(() => beforeLoad({ context: { queryClient: qcGmail } } as never)),
    ).toBe("/access-denied");

    const qcNoProfile = new QueryClient();
    qcNoProfile.setQueryData(["me"], makeMe({ profile: null }));
    expect(
      await catchRedirect(() => beforeLoad({ context: { queryClient: qcNoProfile } } as never)),
    ).toBe("/onboarding");

    const qcReady = new QueryClient();
    const me = makeMe();
    qcReady.setQueryData(["me"], me);
    expect(await beforeLoad({ context: { queryClient: qcReady } } as never)).toEqual({ me });
  });

  it("/_authenticated/onboarding redirects onboarded users to /market", async () => {
    const beforeLoad = OnboardingRoute.options.beforeLoad!;
    const qc = new QueryClient();
    qc.setQueryData(["me"], makeMe());
    expect(await catchRedirect(() => beforeLoad({ context: { queryClient: qc } } as never))).toBe(
      "/market",
    );
  });

  it("/admin and /moderation enforce role checks", async () => {
    const adminGuard = AdminRoute.options.beforeLoad!;
    const modGuard = ModerationRoute.options.beforeLoad!;

    const qcMod = new QueryClient();
    qcMod.setQueryData(["me"], makeMe({ roles: ["student", "moderator"] }));
    expect(
      await catchRedirect(() => adminGuard({ context: { queryClient: qcMod } } as never)),
    ).toBe("/market");
    expect(await catchRedirect(() => modGuard({ context: { queryClient: qcMod } } as never))).toBe(
      undefined,
    );

    const qcStudent = new QueryClient();
    qcStudent.setQueryData(["me"], makeMe({ roles: ["student"] }));
    expect(
      await catchRedirect(() => modGuard({ context: { queryClient: qcStudent } } as never)),
    ).toBe("/market");

    const qcAdmin = new QueryClient();
    qcAdmin.setQueryData(["me"], makeMe({ roles: ["student", "admin"] }));
    expect(
      await catchRedirect(() => adminGuard({ context: { queryClient: qcAdmin } } as never)),
    ).toBeUndefined();
  });
});
