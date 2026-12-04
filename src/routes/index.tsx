import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, Compass, Globe2, Handshake, PieChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/voyager/ThemeProvider";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Voyager — Voyage Budget & Expense Sharing" },
      {
        name: "description",
        content:
          "Share voyage costs with friends in 13 currencies, split bills any way you like and settle up with the fewest transfers.",
      },
      { property: "og:title", content: "Voyager — Voyage Budget & Expense Sharing" },
      {
        property: "og:description",
        content:
          "Multi-currency voyage budgets, flexible splitting and instant settlement — on every device you use.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

const FEATURES = [
  {
    icon: Globe2,
    title: "13 currencies, one total",
    body: "Log every expense in the currency you paid and see the voyage total in yours, converted at fresh rates.",
  },
  {
    icon: Handshake,
    title: "Settle in the fewest transfers",
    body: "Voyager works out everyone's balance and reduces it to the shortest possible list of settlements.",
  },
  {
    icon: PieChart,
    title: "See where it all went",
     body: "Category breakdowns, daily burn rate and paid-versus-owed charts for everyone on the voyage.",
  },
];

function Welcome() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) navigate({ to: "/trips", replace: true });
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <span className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Compass className="h-5 w-5" />
          </span>
          <span className="font-display text-2xl leading-none">Voyager</span>
        </span>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="outline" size="sm">
            <Link to="/auth" search={{}}>Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20">
        <section className="py-14 sm:py-20">
          <p className="text-sm uppercase tracking-widest text-accent">Voyage budgets, shared</p>
          <h1 className="mt-3 max-w-3xl font-display text-5xl leading-tight sm:text-6xl">
            Track what the voyage really costs — and split it fairly.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">
            Keep the ledger with your travel companions on any device. Multiple payers, exact or
            percentage splits, and one clean settlement at the end.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/auth" search={{}}>
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/auth" search={{}}>
                I already have an account
              </Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <Card key={feature.title}>
              <CardContent className="space-y-2 pt-6">
                <feature.icon className="h-6 w-6 text-accent" />
                <h2 className="font-display text-2xl">{feature.title}</h2>
                <p className="text-sm text-muted-foreground">{feature.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
