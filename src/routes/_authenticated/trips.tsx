import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Check,
  ChevronDown,
  Handshake,
  Pencil,
  PiggyBank,
  Plus,
  TrendingUp,
  Trash2,
  Undo2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { PageHeading } from "@/components/voyager/PageHeading";
import { MemberAvatar } from "@/components/voyager/MemberAvatar";
import { CashWithdrawalDialog } from "@/components/voyager/CashWithdrawalDialog";
import { useVoyagerTrip } from "@/lib/voyager/store";
import { formatShortName } from "@/lib/voyager/name";
import { CATEGORY_META } from "@/lib/voyager/categories";
import { formatMoney, formatMoneyWithCode } from "@/lib/voyager/currencies";
import { formatDateLong, formatDateShort } from "@/lib/voyager/dates";
import { Money } from "@/components/voyager/Money";
import {
  cashInPocket,
  categoryTotals,
  expenseInBase,
  memberCashFlow,
  memberTotals,
  pairwiseDebts,
  personalConsumedTotal,
  settlementPlan,
  simplifyDebts,
} from "@/lib/voyager/calc";

import type { CashWithdrawal } from "@/lib/voyager/types";

export const Route = createFileRoute("/_authenticated/trips")({
  head: () => ({
    meta: [
      { title: "Voyage overview — Voyager" },
      {
        name: "description",
        content:
          "Track voyage spending in 13 currencies, split bills between travel companions and settle up with the fewest transfers.",
      },
      { property: "og:title", content: "Voyage overview — Voyager" },
      {
        property: "og:description",
        content:
          "Multi-currency voyage budgets, flexible expense splitting and instant debt settlement — all in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OverviewPage,
});

function OverviewPage() {
  const {
    trip,
    expenses,
    rates,
    currentUser,
    settlements,
    settleDebt,
    unsettleAll,
    withdrawals,
    deleteWithdrawal,
  } = useVoyagerTrip();
  const base = trip.baseCurrency;
  const [busy, setBusy] = useState<string | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [editingWithdrawal, setEditingWithdrawal] = useState<CashWithdrawal | null>(null);

  const totals = useMemo(
    // Your own solo expenses count as personal, so they stay out of group debts.
    () => memberTotals(trip, expenses, rates, settlements, { soloPersonalFor: currentUser.id }),
    [trip, expenses, rates, settlements, currentUser.id],
  );
  const myFlow = useMemo(
    () => memberCashFlow(trip, expenses, rates, settlements, currentUser.id),
    [trip, expenses, rates, settlements, currentUser.id],
  );
  const totalSpend = useMemo(
    () => expenses.reduce((sum, e) => sum + expenseInBase(e, base, rates), 0),
    [expenses, base, rates],
  );
  const myTotals = totals.find((t) => t.memberId === currentUser.id);
  const topCategory = categoryTotals(expenses, base, rates)[0];

  // The plan is built from the expenses alone, then payments are ticked off
  // against it — so settling one transfer never re-routes the others.
  const plan = useMemo(() => {
    const baseline =
      trip.simplifyDebts === false
        ? pairwiseDebts(trip, expenses, rates, [], { soloPersonalFor: currentUser.id })
        : simplifyDebts(
            memberTotals(trip, expenses, rates, [], { soloPersonalFor: currentUser.id }),
            base,
          );
    return settlementPlan(baseline, settlements, base, rates);
  }, [trip, expenses, rates, settlements, base, currentUser.id]);

  const outstanding = plan.filter((t) => !t.settled);
  const done = plan.filter((t) => t.settled);
  const memberName = (id: string) =>
    formatShortName(trip.members.find((m) => m.id === id)?.name) ?? "Someone";

  const days = Math.max(
    1,
    Math.round((new Date(trip.endDate).getTime() - new Date(trip.startDate).getTime()) / 86400000) +
      1,
  );

  // Days that have actually elapsed, so the daily average never divides by future days.
  const elapsedDays = useMemo(() => {
    const start = new Date(`${trip.startDate}T00:00:00`).getTime();
    const passed = Math.floor((Date.now() - start) / 86400000) + 1;
    return Math.max(1, Math.min(days, passed));
  }, [trip.startDate, days]);

  const TopIcon = topCategory ? CATEGORY_META[topCategory.category].icon : TrendingUp;
  const net = myTotals?.net ?? 0;

  // Days left in the trip, so allowances reflect the time actually remaining.
  const daysLeft = useMemo(() => {
    const end = new Date(`${trip.endDate}T23:59:59`).getTime();
    const diff = Math.ceil((end - Date.now()) / 86400000);
    return Math.max(1, Math.min(days, diff));
  }, [trip.endDate, days]);

  // The voyage budget tracks all spending, personal expenses included.
  const groupSpend = totalSpend;
  const globalBudget = trip.globalBudget ?? null;
  const myBudget = currentUser.personalBudget ?? null;
  const mySpend = useMemo(
    () => personalConsumedTotal(expenses, currentUser.id, base, rates),
    [expenses, currentUser.id, base, rates],
  );

  const pockets = useMemo(() => cashInPocket(withdrawals, expenses), [withdrawals, expenses]);
  const pocketsWithCash = pockets.filter((p) => Math.abs(p.remaining) > 0.009);

  return (
    <>
      <PageHeading
        title={trip.name}
        subtitle={
          <>
            <span className="block md:inline">
              {trip.destination} · {formatDateShort(trip.startDate)} →{" "}
              {formatDateLong(trip.endDate)}
            </span>{" "}
            <span className="block md:inline">
              {trip.members.length} travellers · settling in {base}
            </span>
          </>
        }
        action={
          <Button asChild>
            <Link to="/expenses">
              Open ledger <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="p-4 sm:p-6 flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total voyage spend
            </CardTitle>
            <Wallet className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <p className="min-w-0 break-words text-xl font-semibold tnum sm:text-3xl">
              <Money value={formatMoneyWithCode(totalSpend, base)} />
            </p>
            <p className="mt-1 text-xs text-muted-foreground tnum">
              {expenses.length} expenses ·{" "}
              <Money value={formatMoney(totalSpend / elapsedDays, base)} />
              /day
            </p>
            <p className="text-xs text-muted-foreground tnum">
              Day {elapsedDays} of {days}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 sm:p-6 flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {formatShortName(currentUser.name)}&apos;s net balance
            </CardTitle>
            <PiggyBank className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <p
              className={`min-w-0 break-words text-xl font-semibold tnum sm:text-3xl ${net >= 0 ? "text-positive" : "text-negative"}`}
            >
              {net >= 0 ? "+" : "−"}
              <Money value={formatMoney(Math.abs(net), base)} />
            </p>
            <dl className="mt-2 space-y-0.5 text-xs text-muted-foreground tnum">
              <div className="flex justify-between gap-2">
                <dt>Paid out of pocket</dt>
                <dd><Money value={formatMoney(myFlow.paid, base)} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Personal spending</dt>
                <dd><Money value={formatMoney(mySpend, base)} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Lent to others</dt>
                <dd className="text-positive"><Money value={formatMoney(myFlow.lent, base)} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Borrowed from others</dt>
                <dd className="text-negative"><Money value={formatMoney(myFlow.borrowed, base)} /></dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardHeader className="p-4 sm:p-6 flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Biggest category
            </CardTitle>
            <TopIcon className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <p className="min-w-0 break-words font-display text-xl sm:text-3xl">
              {topCategory?.category ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tnum">
              {topCategory ? (
                <>
                  <Money value={formatMoney(topCategory.total, base)} /> ·{" "}
                  {((topCategory.total / (totalSpend || 1)) * 100).toFixed(0)}% of spend
                </>
              ) : (
                "No expenses yet"
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      <section className="mt-6 sm:mt-8 grid gap-3 sm:gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="p-4 sm:p-6 flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="font-display text-xl">Group budget</CardTitle>
            <Wallet className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {globalBudget && globalBudget > 0 ? (
              <BudgetMeter
                spent={groupSpend}
                budget={globalBudget}
                base={base}
                daysLeft={daysLeft}
                paceLabel="Group pace"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                No group budget set. A voyage admin can add one in voyage settings.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 sm:p-6 flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="font-display text-xl">Your budget</CardTitle>
            <PiggyBank className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {myBudget && myBudget > 0 ? (
              <BudgetMeter
                spent={mySpend}
                budget={myBudget}
                base={base}
                daysLeft={daysLeft}
                paceLabel="Your daily allowance"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                You&apos;ve spent <Money value={formatMoney(mySpend, base)} /> so far. Set a private
                cap in voyage settings to track your own pace.
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      <Collapsible open={cashOpen} onOpenChange={setCashOpen} className="mt-4">
        <Card>
          <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 sm:flex sm:flex-row sm:p-6">
            <div className="flex min-w-0 items-center gap-2">
              <Banknote className="h-5 w-5 text-accent" />
              <CardTitle className="font-display text-xl">Cash stash</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingWithdrawal(null);
                  setWithdrawalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />{" "}
                <span className="hidden sm:inline">Log cash withdrawal</span>
                <span className="sm:hidden">Log cash</span>
              </Button>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Show cash held per traveller">
                  <ChevronDown
                    className={cn("h-4 w-4 transition-transform", cashOpen && "rotate-180")}
                  />
                </Button>
              </CollapsibleTrigger>
            </div>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="flex flex-wrap gap-2">
                {pocketsWithCash.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No physical cash tracked yet. Log a withdrawal or currency exchange to see who
                    is carrying banknotes.
                  </p>
                ) : (
                  pocketsWithCash.map((p) => (
                    <span
                      key={`${p.memberId}-${p.currency}`}
                      className={cn(
                        "rounded-full border px-3 py-1 text-sm tnum",
                        p.remaining >= 0
                          ? "border-border bg-muted"
                          : "border-destructive/40 bg-destructive/10 text-destructive",
                      )}
                    >
                      {memberName(p.memberId)}:{" "}
                      <Money value={formatMoneyWithCode(p.remaining, p.currency)} />
                      {p.remaining >= 0 ? " left" : " over"}
                    </span>
                  ))
                )}
              </div>

              {withdrawals.length > 0 && (
                <ul className="divide-y rounded-lg border">
                  {withdrawals.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium tnum">
                          {memberName(w.memberId)} ·{" "}
                          <Money value={formatMoneyWithCode(w.amount, w.currency)} />
                        </p>
                        <p className="truncate text-xs text-muted-foreground tnum">
                          {formatDateLong(w.occurredAt)}
                          {w.chargedAmount ? (
                            <>
                              {" "}
                              · charged{" "}
                              <Money
                                value={formatMoneyWithCode(
                                  w.chargedAmount,
                                  w.chargedCurrency ?? base,
                                )}
                              />
                            </>
                          ) : null}
                          {w.note ? ` · ${w.note}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Edit withdrawal"
                          onClick={() => {
                            setEditingWithdrawal(w);
                            setWithdrawalOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete withdrawal"
                          disabled={busy === w.id}
                          onClick={async () => {
                            setBusy(w.id);
                            try {
                              await deleteWithdrawal(w.id);
                              toast.success("Withdrawal removed");
                            } catch (error) {
                              toast.error(
                                error instanceof Error ? error.message : "Couldn't remove that",
                              );
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <CashWithdrawalDialog
        open={withdrawalOpen}
        onOpenChange={(next) => {
          setWithdrawalOpen(next);
          if (!next) setEditingWithdrawal(null);
        }}
        withdrawal={editingWithdrawal}
      />

      <section className="mt-6 sm:mt-8 grid gap-3 sm:gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between gap-2 p-4 sm:p-6">
            <div>
              <CardTitle className="font-display text-2xl">Settle up</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {trip.simplifyDebts === false
                  ? "Direct transfers between travellers."
                  : "The fewest transfers to square everyone up."}
              </p>
            </div>
            <Handshake className="h-5 w-5 text-accent" />
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
            {plan.length === 0 ? (
              <div className="rounded-lg border border-positive/40 bg-positive/10 px-4 py-6 text-center text-sm text-positive">
                Everyone is square. Nothing to settle.
              </div>
            ) : (
              (() => {
                const involvesMe = (t: (typeof plan)[number]) =>
                  t.fromId === currentUser.id || t.toId === currentUser.id;
                const mine = outstanding.filter(involvesMe);
                const rest = [...outstanding.filter((t) => !involvesMe(t)), ...done];
                const othersPending = outstanding.length - mine.length;
                const renderRow = (t: (typeof plan)[number]) => {
                  const key = `${t.fromId}-${t.toId}-${t.amount}`;
                  const from = trip.members.find((m) => m.id === t.fromId);
                  const to = trip.members.find((m) => m.id === t.toId);
                  const amountDue = t.settled ? t.amount : t.remaining;
                  const iPay = t.fromId === currentUser.id;
                  const iGet = t.toId === currentUser.id;
                  return (
                    <div
                      key={key}
                      className={cn(
                        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card p-3 sm:flex sm:flex-wrap sm:gap-3",
                        t.settled && "opacity-60",
                      )}
                    >
                      {iPay ? (to ? <MemberAvatar member={to} /> : null) : from ? <MemberAvatar member={from} /> : null}
                      <span className="min-w-0 text-sm">
                        {iPay && !t.settled ? (
                          <>
                            You owe <strong className="font-semibold">{memberName(t.toId)}</strong>
                          </>
                        ) : iGet && !t.settled ? (
                          <>
                            <strong className="font-semibold">{memberName(t.fromId)}</strong> owes you
                          </>
                        ) : (
                          <>
                            <strong className="font-semibold">{memberName(t.fromId)}</strong> pays{" "}
                            <strong className="font-semibold">{memberName(t.toId)}</strong>
                          </>
                        )}
                        {t.settled ? null : t.paid > 0.005 ? (
                          <span className="block text-xs text-muted-foreground">
                            Part paid already — <Money value={formatMoney(t.paid, base)} /> of{" "}
                            <Money value={formatMoney(t.amount, base)} />
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "whitespace-nowrap text-right text-lg font-semibold tnum sm:ml-auto sm:text-xl",
                          t.settled && "line-through",
                          !t.settled && iPay && "text-negative",
                          !t.settled && iGet && "text-positive",
                        )}
                      >
                        <Money value={formatMoney(amountDue, base)} />
                      </span>
                      {t.settled ? (
                        <span className="col-span-3 flex items-center justify-center gap-1 rounded-md bg-positive/10 py-1.5 text-xs font-medium text-positive sm:col-auto sm:bg-transparent sm:py-0">
                          <Check className="h-3.5 w-3.5" /> Settled
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="col-span-3 w-full sm:col-auto sm:w-auto"
                          disabled={busy === key}
                          onClick={async () => {
                            setBusy(key);
                            await settleDebt({
                              fromId: t.fromId,
                              toId: t.toId,
                              amount: t.remaining,
                            });
                            toast.success(
                              `Marked settled: ${memberName(t.fromId)} → ${memberName(t.toId)} ${formatMoney(t.remaining, base)}`,
                            );
                            setBusy(null);
                          }}
                        >
                          Mark settled
                        </Button>
                      )}
                    </div>
                  );
                };
                return (
                  <>
                    {mine.length > 0 ? (
                      mine.map(renderRow)
                    ) : (
                      <div className="rounded-lg border border-positive/40 bg-positive/10 px-4 py-4 text-center text-sm text-positive">
                        You&apos;re all squared up!
                        {othersPending > 0
                          ? ` ${othersPending} other settlement${othersPending === 1 ? "" : "s"} pending in the voyage.`
                          : ""}
                      </div>
                    )}
                    {rest.length > 0 ? (
                      <Collapsible open={allOpen} onOpenChange={setAllOpen}>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm" className="w-full text-muted-foreground">
                            {allOpen ? "Hide" : "Show"} all voyage settlements ({plan.length})
                            <ChevronDown
                              className={cn("h-4 w-4 transition-transform", allOpen && "rotate-180")}
                            />
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="space-y-3 pt-2">
                          {rest.map(renderRow)}
                        </CollapsibleContent>
                      </Collapsible>
                    ) : null}
                  </>
                );
              })()
            )}
            {settlements.length > 0 ? (
              <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                <span className="tnum">
                  {settlements.length} settlement{settlements.length === 1 ? "" : "s"} recorded
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    unsettleAll();
                    toast.success("Settlements cleared");
                  }}
                >
                  <Undo2 className="h-3.5 w-3.5" /> Undo all
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="font-display text-2xl">Travellers</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Paid versus fair share, in {base}.</p>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
            {totals.map((t) => {
              const member = trip.members.find((m) => m.id === t.memberId);
              if (!member) return null;
              return (
                <div key={t.memberId} className="flex items-center gap-3">
                  <MemberAvatar member={member} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{formatShortName(member.name)}</p>
                    <p className="text-xs text-muted-foreground tnum">
                      paid <Money value={formatMoney(t.paid, base)} /> · owes{" "}
                      <Money value={formatMoney(t.owed, base)} />
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold tnum ${t.net >= 0 ? "text-positive" : "text-negative"}`}
                  >
                    {t.net >= 0 ? "+" : "−"}
                    <Money value={formatMoney(Math.abs(t.net), base)} />
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>
    </>
  );
}

function BudgetMeter({
  spent,
  budget,
  base,
  daysLeft,
  paceLabel,
}: {
  spent: number;
  budget: number;
  base: import("@/lib/voyager/types").CurrencyCode;
  daysLeft: number;
  paceLabel: string;
}) {
  const pct = (spent / budget) * 100;
  const remaining = budget - spent;
  const tone = pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="min-w-0 break-words text-lg font-semibold tnum sm:text-2xl">
          <Money value={formatMoney(spent, base)} />{" "}
          <span className="text-base text-muted-foreground">
            of <Money value={formatMoney(budget, base)} />
          </span>
        </p>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-medium tnum",
            tone === "ok" && "bg-positive/15 text-positive",
            tone === "warn" && "bg-amber-500/15 text-amber-700 dark:text-amber-300",
            tone === "over" && "bg-destructive/15 text-destructive",
          )}
        >
          {pct.toFixed(0)}%{tone === "over" ? " · over budget" : tone === "warn" ? " · close" : ""}
        </span>
      </div>
      <Progress
        value={Math.min(100, Math.max(0, pct))}
        className={cn(
          "h-2",
          tone === "warn" && "[&>div]:bg-amber-500",
          tone === "over" && "[&>div]:bg-destructive",
        )}
      />
      <p className="text-xs text-muted-foreground tnum">
        {remaining > 0 ? (
          <>
            {paceLabel}: <Money value={formatMoney(remaining / daysLeft, base)} />
            /day over {daysLeft} day{daysLeft === 1 ? "" : "s"} left
          </>
        ) : (
          <>
            <Money value={formatMoney(-remaining, base)} /> over budget
          </>
        )}
      </p>
    </div>
  );
}
