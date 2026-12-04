import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Compass, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { joinTrip, lookupInvite, type InviteInfo } from "@/lib/voyager/trips.functions";
import { SNAPSHOT_KEY } from "@/lib/voyager/store";
import { ThemeToggle } from "@/components/voyager/ThemeProvider";

export const Route = createFileRoute("/join/$code")({
  head: () => ({
    meta: [
      { title: "Join a voyage — Voyager" },
      {
        name: "description",
        content:
          "Join a shared voyage to see the ledger, add expenses and settle up with your travel companions.",
      },
      { property: "og:title", content: "Join a voyage — Voyager" },
      {
        property: "og:description",
        content: "Open the invite to start sharing voyage costs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [state, setState] = useState<"checking" | "ready" | "error">("checking");
  const [message, setMessage] = useState("");
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        navigate({ to: "/auth", search: { redirect: `/join/${code}` }, replace: true });
        return;
      }
      try {
        const info = await lookupInvite({ data: { code } });
        if (!active) return;
        if (info.alreadyMember) {
          navigate({ to: "/trips", replace: true });
          return;
        }
        setInvite(info);
        setState("ready");
      } catch (error) {
        if (!active) return;
        setMessage(error instanceof Error ? error.message : "That invite isn't valid");
        setState("error");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [code, navigate]);

  async function join(memberId?: string) {
    setBusy(true);
    try {
      await joinTrip({
        data: memberId ? { code, memberId } : { code, name: name.trim() },
      });
      await queryClient.invalidateQueries({ queryKey: SNAPSHOT_KEY });
      toast.success("You're in — welcome aboard");
      navigate({ to: "/trips", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't join that voyage");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Compass className="h-5 w-5" />
          </span>
          <span className="font-display text-2xl leading-none">Voyager</span>
        </Link>

        <Card>
          <CardContent className="space-y-5 pt-6">
            {state === "checking" ? (
              <div className="flex justify-center py-10 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : state === "error" ? (
              <div className="space-y-3 text-center">
                <h1 className="font-display text-3xl">This invite didn&apos;t work</h1>
                <p className="text-sm text-muted-foreground">{message}</p>
                <Button asChild variant="outline">
                  <Link to="/trips">Go to my voyages</Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="text-center">
                  <h1 className="font-display text-3xl">Join {invite?.tripName}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">{invite?.destination}</p>
                </div>

                {invite && invite.openMembers.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Are you one of these travellers?</p>
                    <p className="text-xs text-muted-foreground">
                      Pick your spot and it becomes yours
                      {invite.myName ? ` — renamed to ${invite.myName}` : ""} everywhere in the
                      voyage, keeping every expense and balance already logged for it.
                    </p>
                    <div className="space-y-2">
                      {invite.openMembers.map((m) => (
                        <Button
                          key={m.id}
                          variant="outline"
                          className="w-full justify-start"
                          disabled={busy}
                          onClick={() => join(m.id)}
                        >
                          I&apos;m {m.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2 border-t border-border pt-4">
                  <Label htmlFor="join-name">Or join as someone new</Label>
                  <Input
                    id="join-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                  />
                  <Button
                    className="w-full"
                    disabled={busy || !name.trim()}
                    onClick={() => join()}
                  >
                    Join the voyage
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
