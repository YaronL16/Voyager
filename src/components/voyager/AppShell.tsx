import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  ChartNoAxesCombined,
  ChevronDown,
  Compass,
  Copy,
  EllipsisVertical,
  Home,
  LogOut,
  Map,
  ReceiptText,
  Plus,
  RefreshCw,
  Settings2,
  Share2,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { isPlatformAdmin } from "@/lib/voyager/admin.functions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useVoyager } from "@/lib/voyager/store";
import { describeRateAge } from "@/lib/voyager/rates";
import { MemberAvatar } from "./MemberAvatar";
import { NewTripDialog } from "./NewTripDialog";
import { ProfileDialog } from "./ProfileDialog";
import { TripSettingsDialog } from "./TripSettingsDialog";
import { ThemeToggle } from "./ThemeProvider";
import { NotificationCenter } from "./NotificationCenter";

const NAV = [
  { to: "/trips", label: "Overview" },
  { to: "/expenses", label: "Expenses" },
  { to: "/analytics", label: "Analytics" },
  { to: "/map", label: "Map" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const {
    trip,
    trips,
    currentUser,
    setActiveTrip,
    ratesLastFetched,
    ratesStatus,
    refreshRates,
    isAdmin,
    regenerateInvite,
    online,
    pendingSyncCount,
  } = useVoyager();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const checkPlatformAdmin = useServerFn(isPlatformAdmin);
  const { data: isPlatformAdminUser } = useQuery({
    queryKey: ["voyager", "platform-admin"],
    queryFn: () => checkPlatformAdmin(),
    staleTime: 5 * 60 * 1000,
  });

  const inviteUrl =
    trip && typeof window !== "undefined"
      ? `${window.location.origin}/join/${trip.inviteCode}`
      : "";

  async function handleRefresh() {
    const ok = await refreshRates();
    toast[ok ? "success" : "error"](
      ok ? "Exchange rates updated" : "Couldn't reach the rate service — using saved rates",
    );
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    window.localStorage.removeItem("voyager_snapshot_cache");
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: {}, replace: true });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy failed — select the link and copy it manually");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 md:flex md:flex-wrap md:gap-3 md:px-4 md:py-3">
          <Link to="/trips" className="flex shrink-0 items-center gap-2" aria-label="Voyager overview">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Compass className="h-5 w-5" />
            </span>
            <span className="hidden font-display text-2xl leading-none md:inline">Voyager</span>
          </Link>

          {trip ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Switch voyage"
                  className="w-full min-w-0 max-w-[18rem] justify-start gap-1.5 px-2 md:w-auto md:px-3"
                >
                   <span className="hidden text-[10px] uppercase tracking-wide text-muted-foreground md:inline">
                    Voyage
                  </span>
                  <span className="truncate">{trip.name}</span>
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                    {trip.baseCurrency}
                  </span>
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>Your voyages</DropdownMenuLabel>
                {trips.map((t) => (
                  <DropdownMenuItem key={t.id} onSelect={() => setActiveTrip(t.id)}>
                    <span className="flex-1 truncate">{t.name}</span>
                    {t.id === trip.id ? (
                      <span className="text-xs text-accent">current</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{t.baseCurrency}</span>
                    )}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setNewTripOpen(true)}>
                   <Plus className="h-4 w-4" /> New voyage
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}

          <Button className="hidden md:inline-flex" variant="ghost" size="sm" onClick={() => setNewTripOpen(true)}>
             <Plus className="h-4 w-4" /> New voyage
          </Button>

          <div className="ml-auto hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={handleRefresh}
              title="Rates refresh automatically every 7 days"
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", ratesStatus === "loading" && "animate-spin")} />
              <span className="hidden sm:inline">{describeRateAge(ratesLastFetched)}</span>
              <span className="sm:hidden">Rates</span>
            </button>
            {trip ? (
              <>
                <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
                  <Share2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Invite</span>
                </Button>
                <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
                  <Settings2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Voyage &amp; members</span>
                </Button>
              </>
            ) : null}
            {isPlatformAdminUser ? (
              <Link
                to="/admin"
                className="flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent/20"
                activeProps={{ className: "bg-accent/25" }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            ) : null}
            {currentUser ? (
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label="View your profile"
                title="View your profile"
                className="rounded-full ring-offset-background transition-shadow hover:ring-2 hover:ring-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MemberAvatar member={currentUser} />
              </button>
            ) : null}
            <ThemeToggle className="rounded-full" />
            <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Sign out">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
          <div className="flex shrink-0 items-center gap-1">
          <NotificationCenter />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full md:hidden" aria-label="Open account and voyage menu">
                {currentUser ? <MemberAvatar member={currentUser} /> : <EllipsisVertical className="h-5 w-5" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 md:hidden">
              {currentUser ? (
                <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                  <MemberAvatar member={currentUser} className="h-6 w-6 text-[10px]" />
                  <span className="min-w-0 flex-1 truncate">{currentUser.name}</span>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setNewTripOpen(true)}>
                 <Plus className="h-4 w-4" /> New voyage
              </DropdownMenuItem>
              {trip ? (
                <>
                  <DropdownMenuItem onSelect={() => setInviteOpen(true)}>
                    <Share2 className="h-4 w-4" /> Invite travellers
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                     <Settings2 className="h-4 w-4" /> Voyage &amp; members
                  </DropdownMenuItem>
                </>
              ) : null}
              <DropdownMenuItem onSelect={() => void handleRefresh()}>
                <RefreshCw className={cn("h-4 w-4", ratesStatus === "loading" && "animate-spin")} />
                {describeRateAge(ratesLastFetched)}
              </DropdownMenuItem>
              {isPlatformAdminUser ? (
                <DropdownMenuItem asChild>
                  <Link to="/admin"><ShieldCheck className="h-4 w-4" /> Admin</Link>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={(event) => event.preventDefault()} className="flex justify-between">
                <span>Appearance</span>
                <ThemeToggle className="size-8" />
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void handleSignOut()}>
                <LogOut className="h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>

        {trip ? (
          <nav className="mx-auto hidden max-w-6xl gap-1 px-4 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "border-accent text-foreground" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      {!online || pendingSyncCount > 0 ? (
        <div className="border-b border-amber-500/30 bg-amber-500/10">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm text-amber-700 dark:text-amber-300">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            <span>
              {online
                ? `Syncing ${pendingSyncCount} saved ${pendingSyncCount === 1 ? "expense" : "expenses"}…`
                : pendingSyncCount > 0
                  ? `You're offline — ${pendingSyncCount} ${pendingSyncCount === 1 ? "expense is" : "expenses are"} saved on this device and will sync automatically.`
                  : "You're offline — new expenses are saved on this device and sync automatically."}
            </span>
          </div>
        </div>
      ) : null}
      <main className="mx-auto max-w-6xl px-3 py-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-4 md:py-8 md:pb-8">{children}</main>

      {trip ? (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-safe backdrop-blur md:hidden" aria-label="Primary navigation">
          <div className="mx-auto grid max-w-md grid-cols-4">
            {[
              { to: "/trips", label: "Overview", icon: Home },
              { to: "/expenses", label: "Expenses", icon: ReceiptText },
              { to: "/analytics", label: "Analytics", icon: ChartNoAxesCombined },
              { to: "/map", label: "Map", icon: Map },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors"
                  activeProps={{ className: "text-accent" }}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}

      <NewTripDialog open={newTripOpen} onOpenChange={setNewTripOpen} />
      <ProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        onSignOut={() => {
          setProfileOpen(false);
          void handleSignOut();
        }}
      />
      {trip ? <TripSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} /> : null}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-2xl">Invite travel companions</DialogTitle>
            <DialogDescription>
              Share this link or the code. They can claim a traveller you already added, or join as
              someone new.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={inviteUrl} className="text-xs" />
              <Button variant="outline" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Invite code:{" "}
              <span className="font-display text-xl tracking-widest text-foreground">
                {trip?.inviteCode}
              </span>
            </p>
            {isAdmin && trip ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await regenerateInvite(trip.id);
                  toast.success("New invite code generated — the old link no longer works");
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Generate a new code
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
