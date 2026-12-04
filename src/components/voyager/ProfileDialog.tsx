import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, LogOut, Mail, Pencil, ReceiptText, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { toast } from "sonner";
import { getUserProfile, setMyFullName } from "@/lib/voyager/profile.functions";
import { formatShortName } from "@/lib/voyager/name";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useVoyager } from "@/lib/voyager/store";
import { MemberAvatar } from "./MemberAvatar";
import { requestBrowserNotifications } from "./NotificationCenter";
import { PhoneAutomationRow } from "./PhoneAutomationRow";
import { Bell } from "lucide-react";

export function ProfileDialog({
  open,
  onOpenChange,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut: () => void;
}) {
  const { currentUser } = useVoyager();
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getUserProfile);
  const saveName = useServerFn(setMyFullName);
  const { data: profile, isLoading } = useQuery({
    queryKey: ["voyager", "profile"],
    queryFn: () => fetchProfile(),
    enabled: open,
    staleTime: 60 * 1000,
  });

  const [editing, setEditing] = useState(false);
  const [nameValue, setNameValue] = useState("");

  useEffect(() => {
    if (!open) setEditing(false);
  }, [open]);

  const nameMutation = useMutation({
    mutationFn: (fullName: string) => saveName({ data: { fullName } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setEditing(false);
      toast.success("Name updated");
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Could not update name");
    },
  });

  function submitName() {
    const trimmed = nameValue.trim();
    if (trimmed.length < 2 || nameMutation.isPending) return;
    nameMutation.mutate(trimmed);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">Your profile</DialogTitle>
          <DialogDescription>Your account details and activity across Voyager.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
          {currentUser ? <MemberAvatar member={currentUser} className="h-12 w-12 text-base" /> : null}
          <div className="min-w-0 flex-1">
            {editing ? (
              <form
                className="space-y-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitName();
                }}
              >
                <div className="flex items-center gap-1.5">
                  <Input
                    value={nameValue}
                    onChange={(e) => setNameValue(e.target.value)}
                    autoFocus
                    autoComplete="name"
                    className="h-8"
                    placeholder="e.g., Alex Johnson"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    disabled={nameValue.trim().length < 2 || nameMutation.isPending}
                    aria-label="Save name"
                  >
                    {nameMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    onClick={() => setEditing(false)}
                    aria-label="Cancel"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Displayed in ledger as:{" "}
                  <span className="font-medium text-foreground">{formatShortName(nameValue)}</span>
                </p>
              </form>
            ) : (
              <div className="flex items-center gap-1.5">
                <p className="truncate font-medium">
                  {profile?.fullName || currentUser?.name || "Traveller"}
                </p>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6 shrink-0 text-muted-foreground"
                  aria-label="Edit name"
                  onClick={() => {
                    setNameValue(profile?.fullName || currentUser?.name || "");
                    setEditing(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              {isLoading ? "…" : (profile?.email ?? "—")}
            </p>
            {profile?.isPlatformAdmin ? (
              <Badge variant="outline" className="mt-1.5 gap-1 border-accent/40 text-accent">
                <ShieldCheck className="h-3 w-3" /> Platform admin
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-border p-3 text-center">
            <Users className="mx-auto h-4 w-4 text-muted-foreground" />
            <p className="mt-1 font-display text-xl">{isLoading ? "…" : (profile?.tripCount ?? 0)}</p>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Voyages</p>
          </div>
          <div className="rounded-lg border border-border p-3 text-center">
            <ReceiptText className="mx-auto h-4 w-4 text-muted-foreground" />
            <p className="mt-1 font-display text-xl">
              {isLoading ? "…" : (profile?.expenseCount ?? 0)}
            </p>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Expenses</p>
          </div>
          <div className="rounded-lg border border-border p-3 text-center">
            <Sparkles className="mx-auto h-4 w-4 text-muted-foreground" />
            <p className="mt-1 font-display text-xl">
              {isLoading ? "…" : (profile?.adminTripCount ?? 0)}
            </p>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Admin of</p>
          </div>
        </div>

        <BrowserNotificationsRow />
        <PhoneAutomationRow open={open} />

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {profile?.joinedAt
              ? `Member since ${new Date(profile.joinedAt).toLocaleDateString()}`
              : ""}
          </p>
          <Button variant="ghost" size="sm" onClick={onSignOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BrowserNotificationsRow() {
  const [permission, setPermission] = useState<string>("default");
  useEffect(() => {
    setPermission("Notification" in window ? Notification.permission : "unsupported");
  }, []);

  async function enable() {
    const outcome = await requestBrowserNotifications();
    if (outcome === "granted") {
      localStorage.setItem("voyager_notifications_choice", "enabled");
      toast.success("Notifications are on for this device");
    } else if (outcome === "open-in-new-tab") {
      toast.info("Open Voyager in its own browser tab to turn on notifications.");
    } else if (outcome === "denied") {
      toast.info("Notifications are blocked. Allow them in your browser's site settings.");
    }
    setPermission("Notification" in window ? Notification.permission : "unsupported");
  }

  const label =
    permission === "granted"
      ? "On for this device"
      : permission === "denied"
        ? "Blocked — allow in browser site settings"
        : permission === "unsupported"
          ? "Not supported in this browser"
          : "Off";

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div className="flex min-w-0 items-center gap-2">
        <Bell className="h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="text-sm font-medium">Browser notifications</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
      {permission === "default" ? (
        <Button size="sm" variant="outline" onClick={() => void enable()}>
          Enable
        </Button>
      ) : null}
    </div>
  );
}
