import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/voyager/PageHeading";
import { useVoyager } from "@/lib/voyager/store";
import { fetchAdminOverview } from "@/lib/voyager/admin.functions";
import { formatDateLong, formatDateShort } from "@/lib/voyager/dates";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin overview | Voyager" },
      {
        name: "description",
        content: "Platform statistics and every voyage ledger across Voyager, for platform admins.",
      },
      { property: "og:title", content: "Admin overview | Voyager" },
      {
        property: "og:description",
        content: "Platform statistics and every voyage ledger across Voyager.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 font-display text-3xl tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

function AdminPage() {
  const navigate = useNavigate();
  const { setActiveTrip } = useVoyager();
  const loadOverview = useServerFn(fetchAdminOverview);
  const [term, setTerm] = useState("");

  const { data, isPending, error } = useQuery({
    queryKey: ["voyager", "admin-overview"],
    queryFn: () => loadOverview(),
  });

  const rows = useMemo(() => {
    const q = term.trim().toLowerCase();
    const trips = data?.trips ?? [];
    if (!q) return trips;
    return trips.filter((t) =>
      [t.name, t.destination, t.creatorEmail].some((v) => v.toLowerCase().includes(q)),
    );
  }, [data, term]);

  if (isPending) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <p className="text-sm text-muted-foreground">
        This area is only available to platform admins.
      </p>
    );
  }

  function open(tripId: string) {
    setActiveTrip(tripId);
    navigate({ to: "/trips" });
  }

  return (
    <div className="space-y-6">
      <PageHeading title="Admin overview" subtitle="Everything happening across Voyager." />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total voyages" value={String(data.totalTrips)} />
        <Stat label="Registered users" value={String(data.totalUsers)} />
        <Stat label="Expenses logged" value={String(data.totalExpenses)} />
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search voyages, destinations or creators"
              className="pl-9"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4">Voyage</th>
                  <th className="py-2 pr-4">Creator</th>
                  <th className="py-2 pr-4 text-right">Members</th>
                  <th className="py-2 pr-4 text-right">Expenses</th>
                  <th className="py-2 pr-4 text-right">Logged spend</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-t border-border">
                    <td className="py-3 pr-4">
                      <span className="font-medium">{t.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t.destination || "—"} · {formatDateShort(t.startDate)} →{" "}
                        {formatDateLong(t.endDate)} · {t.baseCurrency}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">{t.creatorEmail}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{t.memberCount}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{t.expenseCount}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">
                      {t.totalSpend.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </td>
                    <td className="py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => open(t.id)}>
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-muted-foreground">
                      No voyages match that search.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
