import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app/AppShell";
import { categoriesQuery, meQuery, settingsQuery } from "@/lib/data";
import { isCampusEmail } from "@/lib/campus";

// Member gate: only verified Great Lakes accounts with a completed profile see the app.
// The database enforces the same rule on every table, this just routes people to the right screen.
export const Route = createFileRoute("/_authenticated/_app")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me) throw redirect({ to: "/" });
    if (!isCampusEmail(me.user.email)) throw redirect({ to: "/access-denied" });
    if (!me.profile) throw redirect({ to: "/onboarding" });
    return { me };
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]),
  component: AppShell,
});
