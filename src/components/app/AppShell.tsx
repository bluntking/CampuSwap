import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Store,
  Sparkles,
  Plus,
  LayoutList,
  UserRound,
  Bookmark,
  ShieldCheck,
  BarChart3,
  LogOut,
  Megaphone,
} from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMe } from "@/lib/use-me";
import { isAdmin, isStaff, settingsQuery } from "@/lib/data";
import { signOutEverywhere } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

const desktopLink =
  "rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";
const desktopActive = { className: "bg-accent text-foreground" };

export function AppShell() {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: settings } = useQuery(settingsQuery);
  const notice = settings?.campus_notice?.trim();
  const staff = isStaff(me);
  const admin = isAdmin(me);

  async function signOut() {
    await signOutEverywhere(qc);
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link to="/market" className="shrink-0" aria-label="CampuSwap home">
            <Logo />
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex">
            <Link to="/market" className={desktopLink} activeProps={desktopActive}>
              Marketplace
            </Link>
            <Link to="/wishboard" className={desktopLink} activeProps={desktopActive}>
              ISO Wishboard
            </Link>
            <Link to="/my-listings" className={desktopLink} activeProps={desktopActive}>
              My Listings
            </Link>
            <Link to="/saved" className={desktopLink} activeProps={desktopActive}>
              Saved
            </Link>
            {staff && (
              <Link to="/moderation" className={desktopLink} activeProps={desktopActive}>
                Moderation
              </Link>
            )}
            {admin && (
              <Link to="/admin" className={desktopLink} activeProps={desktopActive}>
                Admin
              </Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <Link to="/saved" className="md:hidden" aria-label="Saved items">
              <Button variant="ghost" size="icon" asChild>
                <span>
                  <Bookmark />
                </span>
              </Button>
            </Link>
            <ThemeToggle />
            <Button asChild variant="teal" className="hidden md:inline-flex">
              <Link to="/sell">
                <Plus /> Post an item
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="ml-1 hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:block"
                aria-label="Account menu"
              >
                <Avatar className="size-9 border-2 border-teal/40">
                  {me.user.avatar && (
                    <AvatarImage src={me.user.avatar} alt="" referrerPolicy="no-referrer" />
                  )}
                  <AvatarFallback className="bg-navy text-xs font-bold text-on-navy">
                    {initials(me.profile.full_name)}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <div className="font-semibold">{me.profile.full_name}</div>
                  <div className="truncate text-xs font-normal text-muted-foreground">
                    {me.user.email}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">
                    <UserRound /> My profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my-listings">
                    <LayoutList /> My listings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/saved">
                    <Bookmark /> Saved items
                  </Link>
                </DropdownMenuItem>
                {staff && (
                  <DropdownMenuItem asChild>
                    <Link to="/moderation">
                      <ShieldCheck /> Moderation
                    </Link>
                  </DropdownMenuItem>
                )}
                {admin && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin">
                      <BarChart3 /> Admin dashboard
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={signOut}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {notice && (
          <div className="border-t bg-amber-soft">
            <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm font-medium text-amber-foreground">
              <Megaphone className="size-4 shrink-0" />
              <span>{notice}</span>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 md:pb-16">
        <Outlet />
      </main>

      <MobileNav />
    </div>
  );
}

function MobileNav() {
  const item =
    "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold text-muted-foreground transition-colors";
  const active = { className: "text-teal" };
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-safe backdrop-blur-xl md:hidden"
      aria-label="Main"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch px-2">
        <Link to="/market" className={item} activeProps={active}>
          <Store className="size-5" />
          Market
        </Link>
        <Link to="/wishboard" className={item} activeProps={active}>
          <Sparkles className="size-5" />
          ISO Board
        </Link>
        <div className="flex flex-1 items-start justify-center">
          <Link
            to="/sell"
            aria-label="Post an item"
            className={cn(
              "-mt-6 flex size-14 items-center justify-center rounded-2xl bg-gradient-teal text-teal-foreground shadow-glow ring-4 ring-background transition-transform active:scale-95",
            )}
          >
            <Plus className="size-7" />
          </Link>
        </div>
        <Link to="/my-listings" className={item} activeProps={active}>
          <LayoutList className="size-5" />
          My Posts
        </Link>
        <Link to="/profile" className={item} activeProps={active}>
          <UserRound className="size-5" />
          Profile
        </Link>
      </div>
    </nav>
  );
}
