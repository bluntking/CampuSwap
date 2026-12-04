import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Bookmark,
  ChevronRight,
  LayoutList,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VerifiedBadge } from "@/components/app/Badges";
import { ProfileForm, type ProfileValues } from "@/components/app/ProfileForm";
import { initials } from "@/components/app/AppShell";
import { errorMessage, isAdmin, isStaff } from "@/lib/data";
import { signOutEverywhere } from "@/lib/auth";
import { formatPhone } from "@/lib/campus";
import { useTheme } from "@/lib/theme";
import { useMe } from "@/lib/use-me";

export const Route = createFileRoute("/_authenticated/_app/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — CampuSwap" },
      { name: "description", content: "Edit your CampuSwap name, batch and WhatsApp number." },
      { property: "og:title", content: "My Profile — CampuSwap" },
      { property: "og:description", content: "Your verified Great Lakes profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();

  const save = useMutation({
    mutationFn: async (v: ProfileValues) => {
      const { error } = await supabase.from("profiles").update(v).eq("id", me.user.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Profile updated");
      qc.invalidateQueries();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  async function signOut() {
    await signOutEverywhere(qc);
    navigate({ to: "/auth", replace: true });
  }

  const row =
    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors hover:bg-accent";

  return (
    <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-3xl bg-hero p-6 text-on-navy">
          <div className="absolute inset-0 grid-pattern opacity-50" />
          <div className="relative flex items-center gap-4">
            <Avatar className="size-16 border-2 border-on-navy/30">
              {me.user.avatar && (
                <AvatarImage src={me.user.avatar} alt="" referrerPolicy="no-referrer" />
              )}
              <AvatarFallback className="bg-teal text-lg font-bold text-teal-foreground">
                {initials(me.profile.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold">{me.profile.full_name}</h1>
              <p className="text-sm text-on-navy-muted">{me.profile.batch}</p>
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <VerifiedBadge />
            {me.roles.includes("admin") && <Badge variant="role">Administrator</Badge>}
            {me.roles.includes("moderator") && <Badge variant="role">Student Council</Badge>}
          </div>
          <div className="relative mt-4 space-y-1 text-sm text-on-navy-muted">
            <p className="flex items-center gap-2">
              <Mail className="size-4" /> {me.user.email}
            </p>
            <p>WhatsApp {formatPhone(me.profile.whatsapp)}</p>
          </div>
        </div>

        <nav className="rounded-3xl border bg-card p-2 shadow-card">
          <Link to="/my-listings" className={row}>
            <LayoutList className="size-5 text-teal" /> My listings
            <ChevronRight className="ml-auto size-4 text-muted-foreground" />
          </Link>
          <Link to="/saved" className={row}>
            <Bookmark className="size-5 text-teal" /> Saved items
            <ChevronRight className="ml-auto size-4 text-muted-foreground" />
          </Link>
          {isStaff(me) && (
            <Link to="/moderation" className={row}>
              <ShieldCheck className="size-5 text-teal" /> Moderation
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </Link>
          )}
          {isAdmin(me) && (
            <Link to="/admin" className={row}>
              <BarChart3 className="size-5 text-teal" /> Admin dashboard
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </Link>
          )}
          <button onClick={toggle} className={`${row} w-full`}>
            {theme === "dark" ? (
              <Sun className="size-5 text-teal" />
            ) : (
              <Moon className="size-5 text-teal" />
            )}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
        </nav>

        <Button
          variant="outline"
          className="w-full text-destructive hover:text-destructive"
          onClick={signOut}
        >
          <LogOut /> Log out
        </Button>
      </div>

      <div className="rounded-3xl border bg-card p-6 shadow-card">
        <h2 className="text-xl font-bold">Edit profile</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Changes update the name and batch on all your posts.
        </p>
        <div className="mt-6">
          <ProfileForm
            key={me.profile.updated_at}
            initial={{
              full_name: me.profile.full_name,
              batch: me.profile.batch,
              whatsapp: me.profile.whatsapp,
            }}
            submitLabel="Save changes"
            pending={save.isPending}
            onSubmit={(v) => save.mutate(v)}
          />
        </div>
      </div>
    </div>
  );
}
