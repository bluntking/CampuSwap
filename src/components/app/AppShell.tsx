import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Store,
  Sparkles,
  SearchCheck,
  Plus,
  ChevronDown,
  LayoutList,
  UserRound,
  ShieldCheck,
  BarChart3,
  LogOut,
  Megaphone,
} from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { LogoutConfirmDialog } from "@/components/app/LogoutConfirmDialog";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { IsoFormDialog } from "@/components/iso/IsoFormDialog";
import { LostFoundFormDialog } from "@/components/lost-found/LostFoundFormDialog";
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
import { isAdmin, isStaff, prefetchAppShellData, settingsQuery } from "@/lib/data";
import {
  getRouteDirection,
  getRouteIndex,
  supportsNativeViewTransition,
} from "@/lib/page-transitions";
import { cn } from "@/lib/utils";

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

interface NavTab {
  to: "/market" | "/wishboard" | "/lost-and-found" | "/my-listings" | "/moderation" | "/admin";
  label: string;
}

export function AppShell() {
  const me = useMe();
  const qc = useQueryClient();
  const pathname = useLocation({ select: (l) => l.pathname });
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [isoOpen, setIsoOpen] = useState(false);
  const [lfOpen, setLfOpen] = useState(false);
  const { data: settings } = useQuery(settingsQuery);
  const notice = settings?.campus_notice?.trim();
  const staff = isStaff(me);
  const admin = isAdmin(me);

  const navTabs: NavTab[] = useMemo(
    () => [
      { to: "/market", label: "Marketplace" },
      { to: "/wishboard", label: "ISO Board" },
      { to: "/lost-and-found", label: "Lost & Found" },
      { to: "/my-listings", label: "My Listings" },
      ...(staff ? [{ to: "/moderation" as const, label: "Moderation" }] : []),
      ...(admin ? [{ to: "/admin" as const, label: "Admin" }] : []),
    ],
    [staff, admin],
  );

  useEffect(() => {
    prefetchAppShellData(qc, me.user.id);
  }, [qc, me.user.id]);

  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [thumb, setThumb] = useState({ left: 0, width: 0, visible: false });

  const prevPathRef = useRef(pathname);
  const dirRef = useRef<"forward" | "backward">("forward");
  if (prevPathRef.current !== pathname) {
    if (getRouteIndex(pathname) !== getRouteIndex(prevPathRef.current)) {
      dirRef.current = getRouteDirection(prevPathRef.current, pathname);
    }
    prevPathRef.current = pathname;
  }

  const syncThumb = useCallback(() => {
    const activeTab = navTabs.find((t) => pathname === t.to || pathname.startsWith(`${t.to}/`));
    const el = activeTab ? tabRefs.current[activeTab.to] : null;
    if (!el) {
      setThumb((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const next = { left: el.offsetLeft, width: el.offsetWidth, visible: true };
    setThumb((prev) =>
      prev.left === next.left && prev.width === next.width && prev.visible === next.visible
        ? prev
        : next,
    );
  }, [navTabs, pathname]);

  useLayoutEffect(() => {
    syncThumb();
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncThumb());
    ro.observe(navEl);
    for (const tab of navTabs) {
      const el = tabRefs.current[tab.to];
      if (el) ro.observe(el);
    }
    return () => ro.disconnect();
  }, [navTabs, syncThumb]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="vt-app-header sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3.5 px-4 py-2.5 md:grid md:grid-cols-[auto_1fr_auto] md:px-7">
          <Link to="/market" className="shrink-0" aria-label="CampuSwap home">
            <Logo />
          </Link>

          <div className="hidden justify-center md:flex">
            <nav
              ref={navRef}
              aria-label="App sections"
              className="relative inline-flex items-center gap-1.5 rounded-[9px] border border-border bg-card p-1"
            >
              <span
                aria-hidden="true"
                className="seg-thumb pointer-events-none absolute top-1 bottom-1 left-0 rounded-[6px] border border-border bg-secondary"
                style={{
                  width: `${thumb.width}px`,
                  transform: `translateX(${thumb.left}px)`,
                  opacity: thumb.visible ? 1 : 0,
                  transition:
                    "transform 170ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)), width 160ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)), opacity 100ms ease",
                }}
              />
              {navTabs.map((tab) => {
                const isActive = pathname === tab.to || pathname.startsWith(`${tab.to}/`);
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    ref={(el) => {
                      tabRefs.current[tab.to] = el;
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative z-10 inline-flex min-h-9 items-center whitespace-nowrap px-4 text-sm font-medium transition-colors duration-150",
                      isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center justify-end gap-2">
            <ThemeToggle />
            <PostCreateMenu
              onOpenIso={() => setIsoOpen(true)}
              onOpenLostFound={() => setLfOpen(true)}
              side="bottom"
              trigger={
                <Button className="hidden md:inline-flex">
                  <Plus className="size-4" /> Post <ChevronDown className="size-3.5 opacity-75" />
                </Button>
              }
            />
            <DropdownMenu>
              <DropdownMenuTrigger
                className="hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:block"
                aria-label="Account menu"
              >
                <Avatar className="size-10 border border-border transition-colors hover:border-primary">
                  {me.user.avatar && (
                    <AvatarImage src={me.user.avatar} alt="" referrerPolicy="no-referrer" />
                  )}
                  <AvatarFallback className="bg-secondary font-mono text-xs font-semibold text-foreground">
                    {initials(me.profile.full_name)}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <div className="font-semibold">{me.profile.full_name}</div>
                  <div className="truncate font-mono text-xs font-normal text-muted-foreground">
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
                  onSelect={(e) => {
                    e.preventDefault();
                    setLogoutOpen(true);
                  }}
                  className="cursor-pointer text-destructive focus:bg-destructive focus:text-destructive-foreground"
                >
                  <LogOut /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {notice && (
          <div className="border-t border-border bg-card">
            <div className="mx-auto flex w-full max-w-[1200px] items-center gap-2 px-4 py-2 text-sm font-medium text-foreground md:px-7">
              <Megaphone className="size-4 shrink-0 text-primary" />
              <span>{notice}</span>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-6 md:px-7 md:pb-16">
        <div
          key={pathname}
          className={
            supportsNativeViewTransition()
              ? "vt-app-page"
              : dirRef.current === "backward"
                ? "page-transition-view-backward"
                : "page-transition-view-forward"
          }
        >
          <Outlet />
        </div>
      </main>

      <MobileNav staff={staff} admin={admin} />
      <MobilePostFab onOpenIso={() => setIsoOpen(true)} onOpenLostFound={() => setLfOpen(true)} />
      <IsoFormDialog open={isoOpen} onOpenChange={setIsoOpen} />
      <LostFoundFormDialog open={lfOpen} onOpenChange={setLfOpen} />
      <LogoutConfirmDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
    </div>
  );
}

function PostCreateMenu({
  trigger,
  side,
  onOpenIso,
  onOpenLostFound,
}: {
  trigger: React.ReactNode;
  side: "top" | "bottom";
  onOpenIso: () => void;
  onOpenLostFound: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={side} sideOffset={10} className="w-52">
        <DropdownMenuLabel className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          Create a post
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="gap-2.5 py-2.5">
          <Link to="/sell">
            <Store className="size-4 text-primary" />
            <span>Sell an item</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onOpenIso} className="gap-2.5 py-2.5">
          <Sparkles className="size-4 text-primary" />
          <span>Post ISO request</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onOpenLostFound} className="gap-2.5 py-2.5">
          <SearchCheck className="size-4 text-primary" />
          <span>Post Lost & Found</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobilePostFab({
  onOpenIso,
  onOpenLostFound,
}: {
  onOpenIso: () => void;
  onOpenLostFound: () => void;
}) {
  return (
    <div className="vt-app-fab fixed bottom-20 right-4 z-40 md:hidden">
      <PostCreateMenu
        side="top"
        onOpenIso={onOpenIso}
        onOpenLostFound={onOpenLostFound}
        trigger={
          <button
            type="button"
            aria-label="Create a post"
            className="flex size-13 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95"
          >
            <Plus className="size-6" />
          </button>
        }
      />
    </div>
  );
}

function MobileNav({ staff, admin }: { staff: boolean; admin: boolean }) {
  const item =
    "flex min-w-[60px] flex-1 shrink-0 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-2 text-[11px] font-medium leading-none text-muted-foreground transition-colors";
  const active = { className: "text-primary font-semibold" };

  return (
    <nav
      className="vt-app-mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-safe backdrop-blur-md md:hidden"
      aria-label="Main"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Link to="/market" className={item} activeProps={active}>
          <Store className="size-5" />
          Market
        </Link>
        <Link to="/wishboard" className={item} activeProps={active}>
          <Sparkles className="size-5" />
          ISO Board
        </Link>
        <Link to="/lost-and-found" className={item} activeProps={active}>
          <SearchCheck className="size-5" />
          Lost/Found
        </Link>
        <Link to="/my-listings" className={item} activeProps={active}>
          <LayoutList className="size-5" />
          My Posts
        </Link>
        <Link to="/profile" className={item} activeProps={active}>
          <UserRound className="size-5" />
          Profile
        </Link>
        {staff && (
          <Link to="/moderation" className={item} activeProps={active}>
            <ShieldCheck className="size-5" />
            Mod
          </Link>
        )}
        {admin && (
          <Link to="/admin" className={item} activeProps={active}>
            <BarChart3 className="size-5" />
            Admin
          </Link>
        )}
      </div>
    </nav>
  );
}
