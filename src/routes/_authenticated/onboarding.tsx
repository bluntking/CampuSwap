import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/app/Logo";
import { ProfileForm, type ProfileValues } from "@/components/app/ProfileForm";
import { errorMessage, meQuery } from "@/lib/data";
import { isCampusEmail } from "@/lib/campus";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Complete your profile — CampuSwap" },
      {
        name: "description",
        content: "Add your name, batch and WhatsApp number to start using CampuSwap.",
      },
      { property: "og:title", content: "Complete your profile — CampuSwap" },
      { property: "og:description", content: "One quick step before you start swapping." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!me) throw redirect({ to: "/" });
    if (!isCampusEmail(me.user.email)) throw redirect({ to: "/access-denied" });
    if (me.profile) throw redirect({ to: "/market" });
  },
  component: Onboarding,
});

function Onboarding() {
  const { data: me } = useSuspenseQuery(meQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const save = useMutation({
    mutationFn: async (v: ProfileValues) => {
      const { error } = await supabase.from("profiles").insert({
        id: me!.user.id,
        email: me!.user.email,
        avatar_url: me!.user.avatar,
        ...v,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["me"] });
      toast.success("You're verified! Welcome to CampuSwap.");
      navigate({ to: "/market", replace: true });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!me) return null;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md animate-fade-up">
        <Logo />
        <div className="mt-8 rounded-[10px] border border-border bg-card p-7">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-secondary px-2.5 py-1 font-mono text-xs font-medium text-muted-foreground">
            <BadgeCheck className="size-3.5 text-primary" /> {me.user.email}
          </span>
          <h1 className="mt-4 font-display text-3xl font-normal tracking-normal">
            Complete your profile
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            We'll use this to fill in your listings automatically. That's all we ask — no hostel
            room, no payment info.
          </p>
          <div className="mt-6">
            <ProfileForm
              initial={{ full_name: me.user.googleName, batch: "", whatsapp: "" }}
              submitLabel="Start swapping"
              pending={save.isPending}
              onSubmit={(v) => save.mutate(v)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
