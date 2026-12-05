import { createFileRoute, redirect } from "@tanstack/react-router";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Hourglass,
  Loader2,
  MessageCircle,
  Package,
  Plus,
  Search,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CategoryIcon, CATEGORY_ICON_OPTIONS } from "@/components/app/CategoryIcon";
import {
  adminUsersInfiniteQuery,
  analyticsQuery,
  categoriesQuery,
  errorMessage,
  isAdmin,
  meQuery,
  settingsQuery,
  type AppRole,
  type Category,
} from "@/lib/data";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/admin")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard — CampuSwap" },
      { name: "description", content: "CampuSwap analytics, roles, categories and settings." },
      { property: "og:title", content: "Admin Dashboard — CampuSwap" },
      { property: "og:description", content: "Run CampuSwap for Great Lakes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (!isAdmin(me)) throw redirect({ to: "/market" });
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(analyticsQuery),
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureInfiniteQueryData(adminUsersInfiniteQuery()),
    ]),
  component: Admin,
});

function Admin() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
          Operations &amp; Telemetry
        </span>
        <h1 className="mt-2 flex items-center gap-2.5 font-display text-3xl font-normal leading-snug tracking-normal sm:text-4xl">
          <BarChart3 className="size-7 text-primary" /> Admin Dashboard
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Live numbers from CampuSwap's database.
        </p>
      </div>
      <Tabs defaultValue="analytics">
        <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-lg border border-border bg-muted p-1">
          <TabsTrigger value="analytics" className="rounded-md px-4 font-mono text-xs">
            Analytics
          </TabsTrigger>
          <TabsTrigger value="users" className="rounded-md px-4 font-mono text-xs">
            Users & roles
          </TabsTrigger>
          <TabsTrigger value="categories" className="rounded-md px-4 font-mono text-xs">
            Categories
          </TabsTrigger>
          <TabsTrigger value="settings" className="rounded-md px-4 font-mono text-xs">
            Settings
          </TabsTrigger>
        </TabsList>
        <TabsContent value="analytics" className="mt-5">
          <AnalyticsPanel />
        </TabsContent>
        <TabsContent value="users" className="mt-5">
          <UsersPanel />
        </TabsContent>
        <TabsContent value="categories" className="mt-5">
          <CategoriesPanel />
        </TabsContent>
        <TabsContent value="settings" className="mt-5">
          <SettingsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
  tone = "accent",
}: {
  icon: typeof Store;
  label: string;
  value: string | number;
  sub?: string;
  tone?: "accent" | "amber" | "freebie" | "urgent" | "whatsapp";
}) {
  const tones = {
    accent: "bg-primary/10 text-primary",
    amber: "bg-amber-soft text-amber-foreground",
    freebie: "bg-freebie-soft text-freebie",
    urgent: "bg-urgent-soft text-urgent",
    whatsapp: "bg-freebie-soft text-whatsapp",
  };
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className={cn("flex size-9 items-center justify-center rounded-lg", tones[tone])}>
        <Icon className="size-4" />
      </div>
      <div className="mt-3 font-mono text-3xl font-medium tabular-nums">{value}</div>
      <div className="text-sm font-semibold">{label}</div>
      {sub && (
        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">{sub}</div>
      )}
    </div>
  );
}

function formatDuration(hours: number | null) {
  if (hours == null) return "—";
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${hours.toFixed(1)} h`;
  return `${(hours / 24).toFixed(1)} days`;
}

function AnalyticsPanel() {
  const { data: a } = useSuspenseQuery(analyticsQuery);
  const soldPct = a.total_listings ? Math.round((a.sold_listings / a.total_listings) * 100) : 0;
  const fulfilledPct = a.iso_total ? Math.round((a.iso_fulfilled / a.iso_total) * 100) : 0;
  const max = Math.max(1, ...a.by_category.map((c) => c.total));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          icon={Package}
          label="Total listings"
          value={a.total_listings}
          sub={`${a.removed_listings} removed by mods`}
        />
        <Stat icon={Store} label="Active listings" value={a.active_listings} />
        <Stat
          icon={CheckCircle2}
          label="Sold items"
          value={a.sold_listings}
          sub={`${soldPct}% of all listings`}
          tone="freebie"
        />
        <Stat icon={Clock} label="Avg. time to sell" value={formatDuration(a.avg_hours_to_sell)} />
        <Stat
          icon={Sparkles}
          label="ISO requests"
          value={a.iso_total}
          sub={`${a.iso_open} open`}
          tone="amber"
        />
        <Stat
          icon={CheckCircle2}
          label="ISO fulfilled"
          value={a.iso_fulfilled}
          sub={`${fulfilledPct}% fulfilment rate`}
          tone="amber"
        />
        <Stat
          icon={MessageCircle}
          label="WhatsApp clicks"
          value={a.whatsapp_clicks}
          sub={`+ ${a.phone_copies} numbers copied`}
          tone="whatsapp"
        />
        <Stat
          icon={Hourglass}
          label="Listings older than 14 days"
          value={a.stale_listings}
          sub="Still active"
          tone="urgent"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-2xl font-normal tracking-normal">
            Listings by category
          </h2>
          <div className="mt-4 space-y-3">
            {a.by_category.map((c) => (
              <div key={c.name}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {c.total} · {c.sold} sold
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="relative h-full rounded-full bg-foreground/25"
                    style={{ width: `${(c.total / max) * 100}%` }}
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-primary"
                      style={{ width: c.total ? `${(c.sold / c.total) * 100}%` : 0 }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col justify-center rounded-xl border border-border bg-card p-6">
          <Users className="size-7 text-primary" />
          <div className="mt-3 font-mono text-5xl font-medium tabular-nums text-foreground">
            {a.members}
          </div>
          <div className="mt-1 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            verified members
          </div>
        </div>
      </div>
    </div>
  );
}

function UsersPanel() {
  const me = useMe();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q), 200);
    return () => window.clearTimeout(timer);
  }, [q]);

  const usersQuery = useInfiniteQuery({
    ...adminUsersInfiniteQuery(debouncedQ),
    placeholderData: keepPreviousData,
  });
  const users = useMemo(
    () => usersQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [usersQuery.data],
  );
  const totalCount = usersQuery.data?.pages[0]?.totalCount ?? users.length;

  const toggle = useMutation({
    mutationFn: async ({ userId, role, on }: { userId: string; role: AppRole; on: boolean }) => {
      const { error } = on
        ? await supabase.from("user_roles").insert({ user_id: userId, role })
        : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, vars) => {
      toast.success("Role updated");
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      if (vars.userId === me.user.id) {
        qc.invalidateQueries({ queryKey: ["me"] });
      }
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const s = q.trim().toLowerCase();
  const list = users.filter(
    (u) => !s || `${u.full_name} ${u.email} ${u.batch}`.toLowerCase().includes(s),
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search members"
            className="pl-9"
          />
        </div>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          Showing {list.length} of {totalCount}
        </span>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="hidden grid-cols-[2fr_1fr_auto_auto] gap-4 border-b border-border bg-muted/50 px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground md:grid">
          <span>Member</span>
          <span>Batch</span>
          <span className="w-28 text-center">Moderator</span>
          <span className="w-28 text-center">Admin</span>
        </div>
        {list.map((u) => (
          <div
            key={u.id}
            className="grid grid-cols-2 items-center gap-3 border-b px-4 py-3 last:border-0 md:grid-cols-[2fr_1fr_auto_auto] md:gap-4"
          >
            <div className="col-span-2 min-w-0 md:col-span-1">
              <div className="truncate font-semibold">
                {u.full_name}{" "}
                {u.id === me.user.id && (
                  <Badge variant="muted" className="ml-1">
                    You
                  </Badge>
                )}
              </div>
              <div className="truncate text-xs text-muted-foreground">{u.email}</div>
            </div>
            <div className="col-span-2 text-sm text-muted-foreground md:col-span-1">{u.batch}</div>
            {(["moderator", "admin"] as AppRole[]).map((role) => {
              const on = u.roles.includes(role);
              const locked = role === "admin" && u.id === me.user.id;
              return (
                <label
                  key={role}
                  className="flex w-28 items-center justify-center gap-2 text-xs md:justify-center"
                >
                  <span className="md:hidden">{role === "admin" ? "Admin" : "Moderator"}</span>
                  <Switch
                    checked={on}
                    disabled={locked || toggle.isPending}
                    onCheckedChange={(v) => toggle.mutate({ userId: u.id, role, on: v })}
                    aria-label={`${role} role for ${u.full_name}`}
                  />
                </label>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        You can't remove your own admin role — ask another admin.
      </p>
      {usersQuery.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => usersQuery.fetchNextPage()}
            disabled={usersQuery.isFetchingNextPage}
          >
            {usersQuery.isFetchingNextPage && <Loader2 className="animate-spin" />} Load more
            members
          </Button>
        </div>
      )}
    </div>
  );
}

function CategoriesPanel() {
  const qc = useQueryClient();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("package");
  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });

  const update = useMutation({
    mutationFn: async ({ slug, patch }: { slug: string; patch: Partial<Category> }) => {
      const { error } = await supabase.from("categories").update(patch).eq("slug", slug);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Category saved");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const add = useMutation({
    mutationFn: async () => {
      const slug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (slug.length < 2) throw new Error("Enter a category name");
      const { error } = await supabase
        .from("categories")
        .insert({ slug, name: name.trim(), icon, sort_order: categories.length + 1 });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Category added");
      setName("");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {categories.map((c) => (
          <CategoryRow
            key={c.slug}
            c={c}
            pending={update.isPending}
            onSave={(patch) => update.mutate({ slug: c.slug, patch })}
          />
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
        className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-4 sm:flex-row"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name"
          maxLength={60}
        />
        <Select value={icon} onValueChange={setIcon}>
          <SelectTrigger className="sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_ICON_OPTIONS.map((i) => (
              <SelectItem key={i} value={i}>
                <span className="flex items-center gap-2">
                  <CategoryIcon name={i} className="size-4" />
                  {i}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" variant="default" disabled={add.isPending}>
          <Plus /> Add
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        Hidden categories disappear from filters and the posting form; existing posts keep their
        category.
      </p>
    </div>
  );
}

function CategoryRow({
  c,
  pending,
  onSave,
}: {
  c: Category;
  pending: boolean;
  onSave: (patch: Partial<Category>) => void;
}) {
  const [name, setName] = useState(c.name);
  const trimmed = name.trim();
  const validName = trimmed.length >= 2 && trimmed.length <= 60;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0">
      <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <CategoryIcon name={c.icon} className="size-4" />
      </span>
      <Input
        value={name}
        maxLength={60}
        disabled={pending}
        onChange={(e) => setName(e.target.value)}
        className="h-9 min-w-0 flex-1"
      />
      {trimmed !== c.name && (
        <Button
          size="sm"
          disabled={pending || !validName}
          onClick={() => onSave({ name: trimmed })}
        >
          Save
        </Button>
      )}
      <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        Visible{" "}
        <Switch
          checked={c.is_active}
          disabled={pending}
          onCheckedChange={(v) => onSave({ is_active: v })}
        />
      </label>
    </div>
  );
}

function SettingsPanel() {
  const qc = useQueryClient();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [notice, setNotice] = useState(settings.campus_notice ?? "");
  const save = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const { error } = await supabase.from("app_settings").update({ value }).eq("key", key);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Setting saved");
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="max-w-2xl space-y-4">
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <Label htmlFor="notice" className="text-base font-bold">
          Campus notice banner
        </Label>
        <p className="text-sm text-muted-foreground">
          Shown at the top of every page. Leave empty to hide.
        </p>
        <Textarea
          id="notice"
          rows={2}
          maxLength={200}
          value={notice}
          onChange={(e) => setNotice(e.target.value)}
          placeholder="e.g. End-of-term sale week! Freebies drive at Block C on Friday."
        />
        <Button
          variant="default"
          disabled={save.isPending}
          onClick={() => save.mutate({ key: "campus_notice", value: notice.trim() })}
        >
          {save.isPending && <Loader2 className="animate-spin" />} Save notice
        </Button>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
        <div>
          <Label className="text-base font-bold">Pause new posts</Label>
          <p className="text-sm text-muted-foreground">
            Students can still browse and chat. Moderators and admins can still post.
          </p>
        </div>
        <Switch
          checked={settings.posting_paused === "true"}
          onCheckedChange={(v) =>
            save.mutate({ key: "posting_paused", value: v ? "true" : "false" })
          }
        />
      </div>
      <div className="rounded-xl border border-border bg-muted/40 p-5 text-sm text-muted-foreground">
        Sign-in is restricted to{" "}
        <span className="font-semibold text-foreground">@greatlakes.edu.in</span> Google accounts.
        This is enforced by the database for every read and write.
      </div>
    </div>
  );
}
