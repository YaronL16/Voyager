import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Copy, KeyRound, Loader2, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  createWebhookToken,
  getWebhookStatus,
  revokeWebhookToken,
  setWebhookTrip,
} from "@/lib/voyager/webhook.functions";
import { useVoyager } from "@/lib/voyager/store";

const AUTO = "auto";

function endpointUrl() {
  if (typeof window === "undefined") return "https://voyagerbudget.app/api/public/expense";
  const host = window.location.hostname;
  const isLocal = host === "localhost" || host.startsWith("127.");
  return `${isLocal ? "https://voyagerbudget.app" : window.location.origin}/api/public/expense`;
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Could not copy — select and copy it manually");
  }
}

export function PhoneAutomationRow({ open }: { open: boolean }) {
  const { trips } = useVoyager();
  const queryClient = useQueryClient();
  const fetchStatus = useServerFn(getWebhookStatus);
  const create = useServerFn(createWebhookToken);
  const setTrip = useServerFn(setWebhookTrip);
  const revoke = useServerFn(revokeWebhookToken);
  const [expanded, setExpanded] = useState(false);
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const key = ["voyager", "webhook-status"];

  const { data: status, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => fetchStatus(),
    enabled: open && expanded,
  });

  useEffect(() => {
    if (!open) setFreshKey(null);
  }, [open]);

  const tripValue = status?.tripId ?? AUTO;

  const createMut = useMutation({
    mutationFn: () => create({ data: { tripId: status?.tripId ?? null } }),
    onSuccess: async (res) => {
      setFreshKey(res.token);
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: () => toast.error("Could not create a key"),
  });
  const tripMut = useMutation({
    mutationFn: (tripId: string | null) => setTrip({ data: { tripId } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
    onError: () => toast.error("Could not change the voyage"),
  });
  const revokeMut = useMutation({
    mutationFn: () => revoke(),
    onSuccess: async () => {
      setFreshKey(null);
      await queryClient.invalidateQueries({ queryKey: key });
      toast.success("Key removed. Your phone can no longer add expenses.");
    },
  });

  const url = endpointUrl();
  const sample = `{"text": "{not_title} {notification}", "lat": "{last_loc_lat}", "lon": "{last_loc_long}"}`;

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded} className="rounded-lg border border-border">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 p-3 text-left">
        <div className="flex min-w-0 items-center gap-2">
          <Smartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-sm font-medium">Phone automation</p>
            <p className="text-xs text-muted-foreground">
              Log Google Pay taps automatically with MacroDroid
            </p>
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t border-border p-3 text-sm">
        {isLoading ? (
          <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Add expenses to</p>
              <Select
                value={tripValue}
                disabled={!status?.hasToken || tripMut.isPending}
                onValueChange={(v) => tripMut.mutate(v === AUTO ? null : v)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AUTO}>Current voyage (by today's date)</SelectItem>
                  {trips.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Expenses arrive as personal, paid by card. Send <code>"personal": false</code> to split
                equally with everyone instead.
              </p>
            </div>

            {freshKey ? (
              <div className="space-y-1 rounded-md bg-muted p-2">
                <p className="text-xs font-medium">Your private key — shown only once</p>
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 break-all text-xs">{freshKey}</code>
                  <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label="Copy key" onClick={() => void copy(freshKey, "Key")}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ) : status?.hasToken ? (
              <p className="text-xs text-muted-foreground">
                Key ending in <span className="font-mono">…{status.hint}</span>
                {status.lastUsedAt
                  ? ` · last used ${new Date(status.lastUsedAt).toLocaleString()}`
                  : " · not used yet"}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={createMut.isPending} onClick={() => createMut.mutate()}>
                <KeyRound className="h-4 w-4" />
                {status?.hasToken ? "Replace key" : "Create key"}
              </Button>
              {status?.hasToken ? (
                <Button size="sm" variant="ghost" disabled={revokeMut.isPending} onClick={() => revokeMut.mutate()}>
                  <Trash2 className="h-4 w-4" /> Remove
                </Button>
              ) : null}
            </div>

            <div className="space-y-1.5 rounded-md border border-dashed border-border p-2 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">MacroDroid setup</p>
              <p>1. Trigger: Notification received → Google Wallet (or your bank app).</p>
              <p>2. Action: HTTP request, method POST, to:</p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all text-foreground">{url}</code>
                <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label="Copy address" onClick={() => void copy(url, "Address")}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p>3. Header: <code>Authorization: Bearer YOUR_KEY</code></p>
              <p>4. Body (JSON), using the notification text magic word:</p>
              <code className="block break-all text-foreground">{sample}</code>
              <p>
                Voyager reads the amount, currency and shop name from the text and picks a category.
                You can also send <code>description</code>, <code>currency</code>, <code>category</code>{" "}
                or <code>payment_method</code> yourself. <code>lat</code>/<code>lon</code> pin it on the map.
              </p>
            </div>
          </>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
