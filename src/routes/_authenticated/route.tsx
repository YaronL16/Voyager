import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { Loader2, MapPinned, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/voyager/AppShell";
import { NewTripDialog } from "@/components/voyager/NewTripDialog";
import { NameSetupDialog } from "@/components/voyager/NameSetupDialog";
import { getMyNameState } from "@/lib/voyager/profile.functions";
import { VoyagerProvider, useVoyager } from "@/lib/voyager/store";
import { joinTrip } from "@/lib/voyager/trips.functions";
import { useOnlineStatus } from "@/lib/voyager/offline";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      // Offline: trust the session saved on this device instead of asking the server.
      const { data: local } = await supabase.auth.getSession();
      if (!local.session) throw redirect({ to: "/auth", search: {} });
      return { user: local.session.user };
    }
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: {} });
    return { user: data.user };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  return (
    <VoyagerProvider>
      <AppShell>
        <NameSetupGate>
          <TripBoundary />
        </NameSetupGate>
      </AppShell>
    </VoyagerProvider>
  );
}

function NameSetupGate({ children }: { children: React.ReactNode }) {
  const fetchNameState = useServerFn(getMyNameState);
  const online = useOnlineStatus();
  const { data, isLoading } = useQuery({
    queryKey: ["voyager", "name-state"],
    queryFn: () => fetchNameState(),
    staleTime: 5 * 60 * 1000,
    enabled: online,
  });
  const [confirmed, setConfirmed] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (data && !data.fullName && !confirmed) {
    return (
      <NameSetupDialog suggestedName={data.metadataName} onDone={() => setConfirmed(true)} />
    );
  }

  return <>{children}</>;
}

function TripBoundary() {
  const { loading, trip } = useVoyager();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!trip) return <Onboarding />;

  return <Outlet />;
}

function Onboarding() {
  const navigate = useNavigate();
  const { refresh, setActiveTrip } = useVoyager();
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);

  async function handleJoin() {
    const trimmed = code.trim();
    if (!trimmed) return;
    setJoining(true);
    try {
      const result = await joinTrip({ data: { code: trimmed } });
      await refresh();
      setActiveTrip(result.tripId);
      navigate({ to: "/trips" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't join that voyage");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="font-display text-4xl">Let&apos;s get your first voyage going</h1>
      <p className="mt-2 text-muted-foreground">
        Start a new voyage ledger, or join one a friend already shared with you.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 pt-6">
            <MapPinned className="h-6 w-6 text-accent" />
            <h2 className="font-display text-2xl">Start a voyage</h2>
            <p className="text-sm text-muted-foreground">
              Name it, pick the currency you&apos;ll settle in, and add your companions.
            </p>
            <Button onClick={() => setNewTripOpen(true)}>Create a voyage</Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 pt-6">
            <Users className="h-6 w-6 text-accent" />
            <h2 className="font-display text-2xl">Join a voyage</h2>
            <p className="text-sm text-muted-foreground">
              Paste the invite code you were given.
            </p>
            <div className="flex gap-2">
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABCD1234"
                className="tracking-widest"
              />
              <Button variant="outline" onClick={handleJoin} disabled={joining || !code.trim()}>
                Join
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <NewTripDialog open={newTripOpen} onOpenChange={setNewTripOpen} />
    </div>
  );
}
