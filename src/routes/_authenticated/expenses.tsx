import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ChevronDown,
  CloudOff,
  Download,
  Handshake,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  User,
} from "lucide-react";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { PageHeading } from "@/components/voyager/PageHeading";
import { MemberAvatar } from "@/components/voyager/MemberAvatar";
import { ExpenseDialog } from "@/components/voyager/ExpenseDialog";
import { SplitwiseImportDialog } from "@/components/voyager/SplitwiseImportDialog";
import { ReceiptLightbox } from "@/components/voyager/ReceiptLightbox";
import { SettlementDialog } from "@/components/voyager/SettlementDialog";
import { useVoyagerTrip } from "@/lib/voyager/store";
import { formatShortName } from "@/lib/voyager/name";
import { CATEGORY_META } from "@/lib/voyager/categories";
import { convertAmount, formatMoney, formatMoneyWithCode } from "@/lib/voyager/currencies";
import { formatDateLong, formatDateShort } from "@/lib/voyager/dates";
import { effectivePersonal } from "@/lib/voyager/calc";
import { buildSplitwiseCsv } from "@/lib/voyager/splitwise";
import { CATEGORIES, type Expense, type Settlement } from "@/lib/voyager/types";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({
    meta: [
      { title: "Expense ledger — Voyager" },
      {
        name: "description",
        content:
          "Every voyage expense with original and converted amounts, payers, and each traveller's exact share.",
      },
      { property: "og:title", content: "Expense ledger — Voyager" },
      {
        property: "og:description",
        content: "Search, filter and edit multi-currency voyage expenses with flexible splits.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { trip, expenses, rates, currentUser, deleteExpense, settlements, deleteSettlement } =
    useVoyagerTrip();
  const base = trip.baseCurrency;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [member, setMember] = useState("all");
  const [scope, setScope] = useState<"all" | "group" | "personal" | "transfers">("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [receipt, setReceipt] = useState<Expense | null>(null);
  const [editingSettlement, setEditingSettlement] = useState<Settlement | null>(null);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [pendingSettlementDelete, setPendingSettlementDelete] = useState<Settlement | null>(null);

  const memberName = (id: string) =>
    formatShortName(trip.members.find((m) => m.id === id)?.name) ?? "Someone";

  function handleExport() {
    const csv = buildSplitwiseCsv(trip, expenses, rates);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
     link.download = `${trip.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "voyage"}-expenses.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("CSV downloaded");
  }

  const filtered = useMemo(
    () =>
      scope === "transfers"
        ? []
        : expenses.filter((e) => {
            const matchesQuery = e.description.toLowerCase().includes(query.trim().toLowerCase());
            const matchesCategory = category === "all" || e.category === category;
            const matchesMember =
              member === "all" ||
              e.splits.some((s) => s.memberId === member && (s.paidAmount || s.owedAmount));
            const personal = effectivePersonal(e, currentUser.id);
            const matchesScope = scope === "all" || (scope === "personal" ? personal : !personal);
            return matchesQuery && matchesCategory && matchesMember && matchesScope;
          }),
    [expenses, query, category, member, scope, currentUser.id],
  );

  // Payments show up in the ledger for editing, but never count as spending.
  const visibleSettlements = useMemo(() => {
    if (scope === "group" || scope === "personal") return [];
    if (category !== "all") return [];
    return settlements.filter((s) => {
      const text = `${memberName(s.fromId)} ${memberName(s.toId)} ${s.note ?? ""}`.toLowerCase();
      const matchesQuery = text.includes(query.trim().toLowerCase());
      const matchesMember = member === "all" || s.fromId === member || s.toId === member;
      return matchesQuery && matchesMember;
    });
    // memberName derives from trip.members, which is part of the dep list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settlements, scope, category, query, member, trip.members]);

  type FeedItem =
    | { kind: "expense"; id: string; date: string; expense: Expense }
    | { kind: "settlement"; id: string; date: string; settlement: Settlement };

  const feed: FeedItem[] = useMemo(
    () =>
      [
        ...filtered.map((e): FeedItem => ({ kind: "expense", id: e.id, date: e.date, expense: e })),
        ...visibleSettlements.map((s): FeedItem => ({
          kind: "settlement",
          id: s.id,
          date: s.settledAt,
          settlement: s,
        })),
      ].sort((a, b) => b.date.localeCompare(a.date)),
    [filtered, visibleSettlements],
  );

  const filteredTotal = filtered.reduce(
    (sum, e) => sum + convertAmount(e.originalCost, e.originalCurrency, base, rates),
    0,
  );

  return (
    <>
      <PageHeading
        title="Expense ledger"
        subtitle={`${filtered.length} of ${expenses.length} expenses · ${formatMoneyWithCode(filteredTotal, base)} shown`}
        action={
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 md:flex">
              <Button variant="outline" onClick={handleExport} disabled={expenses.length === 0}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="h-4 w-4" /> Import CSV (Splitwise compatible)
              </Button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label="Expense actions"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={handleExport} disabled={expenses.length === 0}>
                  <Download className="h-4 w-4" /> Export CSV
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4" /> Import CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              className="hidden md:inline-flex"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add expense
            </Button>
          </div>
        }
      />

      <Tabs
        value={scope}
        onValueChange={(v) => setScope(v as "all" | "group" | "personal" | "transfers")}
        className="mb-3"
      >
        <TabsList className="grid w-full grid-cols-4 md:inline-flex md:w-auto">
          <TabsTrigger className="px-2" value="all">
            All
          </TabsTrigger>
          <TabsTrigger className="px-2" value="group">
            Group
          </TabsTrigger>
          <TabsTrigger className="px-2" value="personal">
            Personal
          </TabsTrigger>
          <TabsTrigger className="px-2" value="transfers">
            Settlements
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="relative col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search descriptions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger>
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={member} onValueChange={setMember}>
          <SelectTrigger>
            <SelectValue placeholder="Member" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Everyone</SelectItem>
            {trip.members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {formatShortName(m.name)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {scope === "transfers" && (
        <div className="mb-4 flex justify-end">
          <Button
            variant="outline"
            onClick={() => {
              setEditingSettlement(null);
              setSettlementOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Record settlement
          </Button>
        </div>
      )}

      {feed.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-display text-2xl">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {scope === "transfers"
                ? "No settlements recorded yet. Record one here, or mark a debt settled on the overview."
                : expenses.length === 0
                   ? "Add your first expense to start tracking this voyage."
                  : "No expenses match these filters."}
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                if (scope === "transfers") {
                  setEditingSettlement(null);
                  setSettlementOpen(true);
                } else {
                  setEditing(null);
                  setDialogOpen(true);
                }
              }}
            >
              <Plus className="h-4 w-4" /> {scope === "transfers" ? "Record settlement" : "Add expense"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:space-y-2 md:divide-y-0 md:border-0 md:bg-transparent">
          {feed.map((item) => {
            if (item.kind === "settlement") {
              const s = item.settlement;
              const isOpen = expanded === s.id;
              return (
                <li key={`s-${s.id}`}>
                  <Card className="overflow-hidden rounded-none border-0 bg-transparent py-0 shadow-none md:rounded-xl md:border md:bg-card md:shadow-sm">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : s.id)}
                      aria-expanded={isOpen}
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left transition active:bg-muted/50 md:px-4 md:py-3"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15">
                        <Handshake className="size-5 text-emerald-700 dark:text-emerald-300" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-sm font-medium md:text-base">
                            {memberName(s.fromId)} → {memberName(s.toId)}
                          </span>
                          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                            Settlement
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground md:text-xs">
                          {formatDateShort(s.settledAt)}
                          {s.note ? ` · ${s.note}` : " · doesn't count as spending"}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="whitespace-nowrap text-sm font-semibold text-muted-foreground tnum md:text-base">
                          {formatMoneyWithCode(s.amount, s.currency)}
                        </span>
                        <ChevronDown
                          className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform",
                            isOpen && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="border-t border-border bg-muted/40 px-3 py-3 md:px-4">
                        <p className="text-xs text-muted-foreground">
                          {formatDateLong(s.settledAt)} · {memberName(s.fromId)} paid{" "}
                          {memberName(s.toId)} {formatMoneyWithCode(s.amount, s.currency)}.
                          Settlements clear debts and are left out of totals, charts and budgets.
                        </p>
                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 md:flex-none"
                            onClick={() => {
                              setEditingSettlement(s);
                              setSettlementOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" /> Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 text-destructive md:flex-none"
                            onClick={() => setPendingSettlementDelete(s)}
                          >
                            <Trash2 className="h-4 w-4" /> Delete
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </Card>
                </li>
              );
            }

            const expense = item.expense;
            const meta = CATEGORY_META[expense.category];
            const Icon = meta.icon;
            const converted = convertAmount(
              expense.originalCost,
              expense.originalCurrency,
              base,
              rates,
            );
            const payers = expense.splits.filter((s) => s.paidAmount > 0);
            const isOpen = expanded === expense.id;

            return (
              <li key={expense.id}>
                <Card className="overflow-hidden rounded-none border-0 bg-transparent py-0 shadow-none md:rounded-xl md:border md:bg-card md:shadow-sm">
                  {/* Mobile: one sleek tappable row */}
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : expense.id)}
                    aria-expanded={isOpen}
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left transition active:bg-muted/50 md:hidden"
                  >
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: `color-mix(in oklab, ${meta.color} 18%, transparent)`,
                      }}
                    >
                      <Icon className="size-5" style={{ color: meta.color }} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{expense.description}</span>
                        {effectivePersonal(expense, currentUser.id) ? (
                          <User
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-label="Personal"
                          />
                        ) : null}
                        {expense.paymentMethod === "cash" ? (
                          <span className="shrink-0 text-[11px]" title="Cash">
                            💵
                          </span>
                        ) : null}
                        {expense.pendingSync ? (
                          <CloudOff
                            className="size-3 shrink-0 text-amber-600 dark:text-amber-300"
                            aria-label="Pending sync"
                          />
                        ) : null}
                      </span>
                      <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {formatDateShort(expense.date)} · {expense.category}
                          {payers.length === 1
                            ? ` · ${formatShortName(trip.members.find((m) => m.id === payers[0]!.memberId)?.name)}`
                            : payers.length > 1
                              ? ` · ${payers.length} payers`
                              : ""}
                        </span>
                        {expense.locationName ? (
                          <MapPin className="size-3 shrink-0" aria-hidden />
                        ) : null}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="text-right">
                        <span className="block whitespace-nowrap text-sm font-semibold tnum">
                          {formatMoneyWithCode(expense.originalCost, expense.originalCurrency)}
                        </span>
                        {expense.originalCurrency !== base ? (
                          <span className="block whitespace-nowrap text-[11px] text-muted-foreground tnum">
                            ≈ {formatMoneyWithCode(converted, base)}
                          </span>
                        ) : null}
                      </span>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform",
                          isOpen && "rotate-180",
                        )}
                        aria-hidden
                      />
                    </span>
                  </button>

                  {/* Desktop row */}
                  <div className="hidden flex-wrap items-center gap-3 px-4 py-3 md:flex">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `color-mix(in oklab, ${meta.color} 18%, transparent)`,
                      }}
                    >
                      <Icon className="h-5 w-5" style={{ color: meta.color }} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <p className="truncate font-medium leading-snug md:text-base">
                          {expense.description}
                        </p>
                        <div className="flex min-w-0 shrink-0 flex-nowrap items-center gap-2">
                          {effectivePersonal(expense, currentUser.id) ? (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              <User className="size-3" aria-hidden /> Personal
                            </span>
                          ) : null}
                          {expense.paymentMethod === "cash" ? (
                            <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              💵 Cash
                            </span>
                          ) : null}
                          {expense.pendingSync ? (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              <CloudOff className="size-3" aria-hidden /> Pending
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
                        <span className="truncate">
                          {formatDateLong(expense.date)} · {expense.category} ·{" "}
                          {payers.length === 0
                            ? "no payer"
                            : payers.length === 1
                              ? `paid by ${formatShortName(trip.members.find((m) => m.id === payers[0]!.memberId)?.name)}`
                              : `${payers.length} payers`}
                        </span>
                        {expense.locationName ? (
                          <span className="flex items-center gap-0.5">
                            · <MapPin className="size-3" aria-hidden />
                            <span className="truncate">{expense.locationName}</span>
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="whitespace-nowrap text-sm font-semibold tnum md:text-base">
                        {formatMoneyWithCode(expense.originalCost, expense.originalCurrency)}
                      </p>
                      {expense.originalCurrency !== base ? (
                        <p className="whitespace-nowrap text-[11px] text-muted-foreground tnum md:text-xs">
                          ≈ {formatMoneyWithCode(converted, base)}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      {expense.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setReceipt(expense)}
                          className="shrink-0 rounded-md ring-offset-background transition hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          aria-label={`View receipt for ${expense.description}`}
                        >
                          <img
                            src={expense.receiptUrl}
                            alt=""
                            className="size-10 rounded-md border border-border object-cover"
                          />
                        </button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Show shares"
                        onClick={() => setExpanded(isOpen ? null : expense.id)}
                      >
                        <ChevronDown
                          className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")}
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Edit expense"
                        onClick={() => {
                          setEditing(expense);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete expense"
                        onClick={() => setPendingDelete(expense)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="border-t border-border bg-muted/40 px-3 py-3 md:px-4">
                      <div className="mb-2 md:hidden">
                        <p className="break-words text-sm font-medium">{expense.description}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDateLong(expense.date)}
                          {expense.locationName ? ` · ${expense.locationName}` : ""}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {effectivePersonal(expense, currentUser.id) ? (
                            <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              <User className="size-3" aria-hidden /> Personal
                            </span>
                          ) : null}
                          {expense.paymentMethod === "cash" ? (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              💵 Cash
                            </span>
                          ) : (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              💳 Card
                            </span>
                          )}
                          {expense.pendingSync ? (
                            <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              <CloudOff className="size-3" aria-hidden /> Pending
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <table className="w-full table-fixed text-xs sm:text-sm">
                        <thead>
                          <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="py-1 font-medium">Traveller</th>
                            <th className="py-1 text-right font-medium">Paid</th>
                            <th className="py-1 text-right font-medium">Share</th>
                            <th className="py-1 text-right font-medium">Net</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trip.members.map((m) => {
                            const split = expense.splits.find((s) => s.memberId === m.id);
                            const paid = split?.paidAmount ?? 0;
                            const owedShare = split?.owedAmount ?? 0;
                            const netValue = paid - owedShare;
                            return (
                              <tr key={m.id} className="border-t border-border/60">
                                <td className="w-[40%] py-1.5">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <MemberAvatar member={m} className="h-6 w-6 text-[10px]" />
                                    <span className="truncate">{formatShortName(m.name)}</span>
                                  </span>
                                </td>
                                <td className="py-1.5 text-right tnum">
                                  {formatMoney(paid, expense.originalCurrency)}
                                </td>
                                <td className="py-1.5 text-right tnum">
                                  {formatMoney(owedShare, expense.originalCurrency)}
                                </td>
                                <td
                                  className={cn(
                                    "py-1.5 text-right font-semibold tnum",
                                    netValue >= 0 ? "text-positive" : "text-negative",
                                  )}
                                >
                                  {netValue >= 0 ? "+" : "−"}
                                  {formatMoney(Math.abs(netValue), expense.originalCurrency)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div className="mt-3 flex items-center gap-2 md:hidden">
                        {expense.receiptUrl ? (
                          <button
                            type="button"
                            onClick={() => setReceipt(expense)}
                            className="shrink-0 rounded-md ring-offset-background transition hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            aria-label={`View receipt for ${expense.description}`}
                          >
                            <img
                              src={expense.receiptUrl}
                              alt=""
                              className="size-10 rounded-md border border-border object-cover"
                            />
                          </button>
                        ) : null}
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            setEditing(expense);
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 text-destructive"
                          onClick={() => setPendingDelete(expense)}
                        >
                          <Trash2 className="h-4 w-4" /> Delete
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Button
        className="fixed right-4 z-30 h-14 rounded-full px-5 shadow-lg bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:hidden"
        onClick={() => {
          setEditing(null);
          setDialogOpen(true);
        }}
      >
        <Plus className="h-5 w-5" /> Add expense
      </Button>

      <ExpenseDialog open={dialogOpen} onOpenChange={setDialogOpen} expense={editing} />

      <SplitwiseImportDialog open={importOpen} onOpenChange={setImportOpen} />

      <ReceiptLightbox
        open={receipt !== null}
        onOpenChange={(open) => !open && setReceipt(null)}
        url={receipt?.receiptUrl ?? null}
        title={receipt?.description ?? "Receipt"}
      />

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{pendingDelete?.description}&rdquo; will be removed and balances recalculated.
              This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) {
                  deleteExpense(pendingDelete.id);
                  toast.success("Expense deleted");
                }
                setPendingDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SettlementDialog
        open={settlementOpen}
        onOpenChange={(open) => {
          setSettlementOpen(open);
          if (!open) setEditingSettlement(null);
        }}
        settlement={editingSettlement}
      />

      <AlertDialog
        open={pendingSettlementDelete !== null}
        onOpenChange={(open) => !open && setPendingSettlementDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this settlement?</AlertDialogTitle>
            <AlertDialogDescription>
              The debt between{" "}
              {pendingSettlementDelete ? memberName(pendingSettlementDelete.fromId) : ""} and{" "}
              {pendingSettlementDelete ? memberName(pendingSettlementDelete.toId) : ""} will come
              back. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingSettlementDelete) {
                  deleteSettlement(pendingSettlementDelete.id);
                  toast.success("Settlement deleted");
                }
                setPendingSettlementDelete(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
