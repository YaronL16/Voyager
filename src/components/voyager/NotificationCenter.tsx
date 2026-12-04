import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Bell, BellRing, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMyNameState } from "@/lib/voyager/profile.functions";
import { cn } from "@/lib/utils";

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

const CHOICE_KEY = "voyager_notifications_choice";

export type PushOutcome = "granted" | "denied" | "unsupported" | "open-in-new-tab";

export async function requestBrowserNotifications(): Promise<PushOutcome> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  if (window.top !== window.self) return "open-in-new-tab";
  const result =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  return result === "granted" ? "granted" : "denied";
}

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function NotificationCenter({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data: items = [] } = useQuery({
    queryKey: ["voyager", "notifications", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title, body, link, is_read, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as NotificationRow[];
    },
  });

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const row = payload.new as NotificationRow;
          queryClient.invalidateQueries({ queryKey: ["voyager", "notifications", userId] });
          queryClient.invalidateQueries({ queryKey: ["voyager"] });
          toast(row.title, { description: row.body });
          if (
            "Notification" in window &&
            Notification.permission === "granted" &&
            document.visibilityState !== "visible"
          ) {
            try {
              const n = new Notification(row.title, { body: row.body, icon: "/favicon.png", tag: row.id });
              n.onclick = () => {
                window.focus();
                navigate({ to: "/expenses" });
              };
            } catch {
              /* some mobile browsers only allow service-worker notifications */
            }
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient, navigate]);

  const unread = items.filter((n) => !n.is_read).length;

  const markAllRead = useCallback(async () => {
    if (!userId || unread === 0) return;
    await supabase.from("notifications").update({ is_read: true }).eq("is_read", false);
    queryClient.invalidateQueries({ queryKey: ["voyager", "notifications", userId] });
  }, [userId, unread, queryClient]);

  async function openItem(item: NotificationRow) {
    setOpen(false);
    if (!item.is_read) {
      await supabase.from("notifications").update({ is_read: true }).eq("id", item.id);
      queryClient.invalidateQueries({ queryKey: ["voyager", "notifications", userId] });
    }
    navigate({ to: "/expenses" });
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={cn("relative rounded-full", className)}
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          >
            <Bell className="h-5 w-5" />
            {unread > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-0">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="font-display text-lg">Notifications</p>
            <Button variant="ghost" size="sm" onClick={() => void markAllRead()} disabled={unread === 0}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No notifications yet. You'll hear here when travellers change expenses you're part of.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void openItem(item)}
                  className={cn(
                    "flex w-full gap-3 border-b border-border px-4 py-3 text-left last:border-0 hover:bg-muted/60",
                    !item.is_read && "bg-accent/5",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      item.is_read ? "bg-transparent" : "bg-accent",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words">{item.title}</span>
                    <span className="block text-xs text-muted-foreground">{item.body}</span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {timeAgo(item.created_at)}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
      <NotificationPrompt />
    </>
  );
}

function NotificationPrompt() {
  const fetchNameState = useServerFn(getMyNameState);
  const { data } = useQuery({
    queryKey: ["voyager", "name-state"],
    queryFn: () => fetchNameState(),
    staleTime: 5 * 60 * 1000,
  });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data?.fullName) return;
    if (!("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    if (localStorage.getItem(CHOICE_KEY)) return;
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [data?.fullName]);

  function decline() {
    localStorage.setItem(CHOICE_KEY, "declined");
    setOpen(false);
  }

  async function enable() {
    setBusy(true);
    try {
      const outcome = await requestBrowserNotifications();
      if (outcome === "granted") {
        localStorage.setItem(CHOICE_KEY, "enabled");
        toast.success("Notifications are on for this device");
        setOpen(false);
      } else if (outcome === "open-in-new-tab") {
        toast.info("Open Voyager in its own browser tab to turn on notifications.");
      } else if (outcome === "denied") {
        localStorage.setItem(CHOICE_KEY, "declined");
        toast.info("Notifications are blocked. You can allow them in your browser's site settings.");
        setOpen(false);
      } else {
        toast.info("This browser doesn't support notifications.");
        setOpen(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : decline())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <BellRing className="h-7 w-7 text-accent" />
          <DialogTitle className="font-display text-2xl">Stay updated on voyage expenses</DialogTitle>
          <DialogDescription>
            Get notified on this device when travellers add, edit, or remove expenses you're part of.
            You'll always see updates under the bell icon too.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" onClick={decline}>Not now</Button>
          <Button onClick={() => void enable()} disabled={busy}>Enable notifications</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}