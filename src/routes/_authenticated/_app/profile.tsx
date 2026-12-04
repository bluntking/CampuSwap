import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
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
import { LogoutConfirmDialog } from "@/components/app/LogoutConfirmDialog";
import { PageHeader } from "@/components/app/PageHeader";
import { initials } from "@/components/app/AppShell";
import { errorMessage, isAdmin, isStaff } from "@/lib/data";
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
  const { theme, toggle } = useTheme();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const save = useMutation({
    mutationFn: async (v: ProfileValues) => {
      const { error } = await supabase.from("profiles").update(v).eq("id", me.user.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Profile updated");
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["listings"] });
      qc.invalidateQueries({ queryKey: ["iso"] });
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const row =
    "flex items-center gap-3 px-4 py-3.5 text-sm font-medium transition-colors hover:bg-muted/60 active:scale-[0.99]";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        subtitle="Manage your batch, WhatsApp number, and theme preferences."
      />
      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-4">
              <Avatar className="size-16 border border-border">
                {me.user.avatar && (
                  <AvatarImage src={me.user.avatar} alt="" referrerPolicy="no-referrer" />
                )}
                <AvatarFallback className="bg-primary font-display text-xl font-normal text-primary-foreground">
                  {initials(me.profile.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h2 className="truncate font-display text-3xl font-normal leading-tight tracking-normal text-foreground">
                  {me.profile.full_name}
                </h2>
                <p className="font-mono text-xs text-muted-foreground">{me.profile.batch}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <VerifiedBadge />
              {me.roles.includes("admin") && <Badge variant="role">Administrator</Badge>}
              {me.roles.includes("moderator") && <Badge variant="role">Student Council</Badge>}
            </div>
            <div className="mt-4 space-y-1.5 border-t border-border pt-4 font-mono text-xs tabular-nums text-muted-foreground">
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 shrink-0" /> {me.user.email}
              </p>
              <p>WhatsApp {formatPhone(me.profile.whatsapp)}</p>
            </div>
          </div>

          <nav className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            <Link to="/my-listings" className={row}>
              <LayoutList className="size-4 text-primary" /> My listings
              <ChevronRight className="ml-auto size-4 text-muted-foreground" />
            </Link>
            {isStaff(me) && (
              <Link to="/moderation" className={row}>
                <ShieldCheck className="size-4 text-primary" /> Moderation
                <ChevronRight className="ml-auto size-4 text-muted-foreground" />
              </Link>
            )}
            {isAdmin(me) && (
              <Link to="/admin" className={row}>
                <BarChart3 className="size-4 text-primary" /> Admin dashboard
                <ChevronRight className="ml-auto size-4 text-muted-foreground" />
              </Link>
            )}
            <button onClick={toggle} className={`${row} w-full text-left`}>
              {theme === "dark" ? (
                <Sun className="size-4 text-primary" />
              ) : (
                <Moon className="size-4 text-primary" />
              )}
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </button>
          </nav>

          <Button
            variant="outline"
            className="w-full text-destructive hover:border-destructive hover:bg-destructive hover:text-destructive-foreground"
            onClick={() => setLogoutOpen(true)}
          >
            <LogOut /> Log out
          </Button>
          <LogoutConfirmDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <h2 className="font-display text-2xl font-normal tracking-normal">Edit profile</h2>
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
    </div>
  );
}
