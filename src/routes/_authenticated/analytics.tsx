import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageHeading } from "@/components/voyager/PageHeading";
import { useVoyagerTrip } from "@/lib/voyager/store";
import { formatShortName } from "@/lib/voyager/name";
import { CATEGORY_META } from "@/lib/voyager/categories";
import { formatMoney, formatMoneyWithCode } from "@/lib/voyager/currencies";
import { formatDateShort } from "@/lib/voyager/dates";
import {
  categoryTotals,
  categoryTotalsForMember,
  dailyTotals,
  memberTotals,
} from "@/lib/voyager/calc";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Voyage analytics — Voyager" },
      {
        name: "description",
        content:
          "See spend by category, daily and cumulative spending, and how much each traveller paid versus owed.",
      },
      { property: "og:title", content: "Voyage analytics — Voyager" },
      {
        property: "og:description",
        content: "Charts for category spend, daily burn rate and per-traveller balances.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const { trip, expenses, rates, settlements } = useVoyagerTrip();
  const base = trip.baseCurrency;

  const [pieMember, setPieMember] = useState("all");
  const [pieMode, setPieMode] = useState<"owed" | "paid">("owed");

  const byCategory = useMemo(
    () =>
      pieMember === "all"
        ? categoryTotals(expenses, base, rates)
        : categoryTotalsForMember(expenses, pieMember, pieMode, base, rates),
    [expenses, base, rates, pieMember, pieMode],
  );
  const groupCategoryTotal = useMemo(
    () => categoryTotals(expenses, base, rates).reduce((sum, c) => sum + c.total, 0),
    [expenses, base, rates],
  );
  const byDay = useMemo(() => dailyTotals(expenses, base, rates), [expenses, base, rates]);
  const totals = useMemo(
    // Analytics shows everything a traveller spent, personal expenses included.
    () => memberTotals(trip, expenses, rates, settlements, { includePersonal: true }),
    [trip, expenses, rates, settlements],
  );
  const total = groupCategoryTotal;
  const pieTotal = byCategory.reduce((sum, c) => sum + c.total, 0);
  const selectedMember = trip.members.find((m) => m.id === pieMember);
  const firstName = selectedMember ? formatShortName(selectedMember.name) : "";
  const pieTitle = selectedMember
    ? `${firstName}'s ${pieMode === "owed" ? "Share" : "Out-of-Pocket Spend"} by Category`
    : "Group Spending by Category";
  const pieSubtitle = selectedMember
    ? pieMode === "owed"
      ? `What ${firstName} consumed, in ${base}.`
      : `What ${firstName} fronted at checkout, in ${base}.`
    : `Everything the group spent, in ${base}.`;

  const memberData = totals.map((t) => ({
    name: formatShortName(trip.members.find((m) => m.id === t.memberId)?.name),
    Paid: Number(t.paid.toFixed(2)),
    Owed: Number(t.owed.toFixed(2)),
  }));

  const dayData = byDay.map((d) => ({
    date: formatDateShort(d.date),
    Daily: Number(d.total.toFixed(2)),
    Cumulative: Number(d.cumulative.toFixed(2)),
  }));

  const tooltipStyle = {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "0.5rem",
    color: "var(--popover-foreground)",
    fontSize: "12px",
  } as const;

  if (expenses.length === 0) {
    return (
      <>
        <PageHeading title="Analytics" subtitle={`Spending patterns in ${base}`} />
        <Card>
          <CardContent className="py-16 text-center">
            <p className="font-display text-xl sm:text-2xl">No data to chart yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a few expenses and the charts will fill in.
            </p>
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title="Analytics"
        subtitle={`${formatMoneyWithCode(total, base)} across ${expenses.length} expenses, converted at today's rates`}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="font-display text-xl sm:text-2xl">{pieTitle}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{pieSubtitle}</p>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="mb-3 grid gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Select value={pieMember} onValueChange={setPieMember}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue placeholder="Member" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Members (Entire Group)</SelectItem>
                  {trip.members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {formatShortName(m.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedMember ? (
                <div className="grid grid-cols-2 rounded-md border border-border p-0.5">
                  {(
                    [
                      ["owed", "Their Consumed Share"],
                      ["paid", "Paid Out-of-Pocket"],
                    ] as const
                  ).map(([value, label]) => (
                    <Button
                      key={value}
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-pressed={pieMode === value}
                      onClick={() => setPieMode(value)}
                      className={cn(
                        "h-8 rounded-sm px-2 sm:px-2.5 text-[10px] sm:text-xs",
                        pieMode === value && "bg-secondary text-secondary-foreground",
                      )}
                    >
                      <span className="sm:hidden">{value === "owed" ? "Consumed" : "Paid"}</span>
                      <span className="hidden sm:inline">{label}</span>
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>

            {byCategory.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-4 py-14 text-center text-sm text-muted-foreground">
                No expenses logged for this member in this view.
              </div>
            ) : (
              <>
                <div className="relative h-60 sm:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={byCategory}
                        dataKey="total"
                        nameKey="category"
                        cx="50%"
                        cy="48%"
                        innerRadius={62}
                        outerRadius={104}
                        paddingAngle={2}
                        stroke="var(--card)"
                      >
                        {byCategory.map((entry) => (
                          <Cell key={entry.category} fill={CATEGORY_META[entry.category].color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value: number) => formatMoney(value, base)}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-x-0 top-[48%] -translate-y-1/2 text-center">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Total
                    </p>
                    <p className="font-display text-xl tnum">{formatMoney(pieTotal, base)}</p>
                  </div>
                </div>
                <p className="mt-2 text-sm text-muted-foreground tnum">
                  {formatMoneyWithCode(pieTotal, base)} across {byCategory.length}{" "}
                  {byCategory.length === 1 ? "category" : "categories"}
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {byCategory.map((c) => (
                    <li key={c.category} className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CATEGORY_META[c.category].color }}
                      />
                      <span className="flex-1 truncate">{c.category}</span>
                      <span className="tnum text-muted-foreground">
                        {((c.total / (pieTotal || 1)) * 100).toFixed(0)}%
                      </span>
                      <span className="w-20 sm:w-24 text-right tnum font-medium">
                        {formatMoney(c.total, base)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="font-display text-xl sm:text-2xl">
              Daily &amp; cumulative spend
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="h-60 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dayData}>
                  <defs>
                    <linearGradient id="cumFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" width={48} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number) => formatMoney(value, base)}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Area
                    type="monotone"
                    dataKey="Cumulative"
                    stroke="var(--chart-2)"
                    fill="url(#cumFill)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="Daily"
                    stroke="var(--chart-1)"
                    fill="var(--chart-1)"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="font-display text-xl sm:text-2xl">
              Paid vs owed per traveller
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="h-60 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={memberData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" width={48} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number) => formatMoney(value, base)}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="Paid" fill="var(--chart-3)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Owed" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
