import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Camera, Loader2, MapPin, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_META } from "@/lib/voyager/categories";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { MemberAvatar } from "./MemberAvatar";
import { PlaceSearchInput } from "./PlaceSearchInput";
import { useVoyagerTrip } from "@/lib/voyager/store";
import { detectLocation } from "@/lib/voyager/geo";
import {
  CATEGORIES,
  type Category,
  type CurrencyCode,
  type Expense,
  type PaymentMethod,
} from "@/lib/voyager/types";
import { CURRENCIES, CURRENCY_LIST, formatMoney } from "@/lib/voyager/currencies";
import { effectivePersonal, splitByShares, splitEqually } from "@/lib/voyager/calc";

type SplitMode = "equal" | "exact" | "percent" | "shares";

const num = (value: string | undefined) => {
  const parsed = Number.parseFloat((value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};

export function ExpenseDialog({
  open,
  onOpenChange,
  expense,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Expense | null;
}) {
  const { trip, currentUser, saveExpense } = useVoyagerTrip();
  const members = trip.members;

  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("Food & Dining");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cost, setCost] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(trip.baseCurrency);
  const [paid, setPaid] = useState<Record<string, string>>({});
  const [splitMode, setSplitMode] = useState<SplitMode>("equal");
  const [participants, setParticipants] = useState<string[]>([]);
  const [exact, setExact] = useState<Record<string, string>>({});
  const [percent, setPercent] = useState<Record<string, string>>({});
  const [shares, setShares] = useState<Record<string, string>>({});
  const [locationName, setLocationName] = useState("");
  const [coords, setCoords] = useState<{ lat: number | null; lon: number | null }>({
    lat: null,
    lon: null,
  });
  const [isPersonal, setIsPersonal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [detecting, setDetecting] = useState(false);
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (expense) {
      setDescription(expense.description);
      setCategory(expense.category);
      setDate(expense.date.slice(0, 10));
      setCost(String(expense.originalCost));
      setCurrency(expense.originalCurrency);
      const nextPaid: Record<string, string> = {};
      const nextExact: Record<string, string> = {};
      for (const split of expense.splits) {
        if (split.paidAmount) nextPaid[split.memberId] = String(split.paidAmount);
        if (split.owedAmount) nextExact[split.memberId] = String(split.owedAmount);
      }
      setPaid(nextPaid);
      setExact(nextExact);
      setPercent({});
      setShares({});
      setParticipants(expense.splits.filter((s) => s.owedAmount > 0).map((s) => s.memberId));
      setSplitMode("exact");
      setLocationName(expense.locationName ?? "");
      setCoords({ lat: expense.latitude ?? null, lon: expense.longitude ?? null });
      setReceiptPath(expense.receiptPath ?? null);
      setReceiptPreview(expense.receiptUrl ?? null);
      setReceiptData(null);
      setIsPersonal(effectivePersonal(expense, currentUser.id));
      setPaymentMethod(expense.paymentMethod ?? "card");
    } else {
      setDescription("");
      setCategory("Food & Dining");
      setDate(new Date().toISOString().slice(0, 10));
      setCost("");
      setCurrency(trip.baseCurrency);
      setPaid({ [currentUser.id]: "" });
      setExact({});
      setPercent({});
      setShares({});
      setParticipants(members.map((m) => m.id));
      setSplitMode("equal");
      setLocationName("");
      setCoords({ lat: null, lon: null });
      setReceiptPath(null);
      setReceiptPreview(null);
      setReceiptData(null);
      setIsPersonal(false);
      setPaymentMethod("card");
    }
  }, [open, expense, trip.baseCurrency, currentUser.id, members]);

  // Best-effort geotagging for brand-new expenses only; every failure is silent.
  useEffect(() => {
    if (!open || expense) return;
    let cancelled = false;
    setDetecting(true);
    void detectLocation()
      .then((result) => {
        if (cancelled || !result) return;
        setCoords({ lat: result.latitude, lon: result.longitude });
        if (result.locationName) {
          setLocationName((current) => (current.trim() ? current : result.locationName!));
        }
      })
      .finally(() => {
        if (!cancelled) setDetecting(false);
      });
    return () => {
      cancelled = true;
      setDetecting(false);
    };
  }, [open, expense]);

  function handleReceiptFile(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Receipts need to be photos or images");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("That image is over 10MB — try a smaller photo");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      if (!result) return;
      setReceiptData(result);
      setReceiptPreview(result);
      setReceiptPath(null);
    };
    reader.onerror = () => toast.error("Couldn't read that image");
    reader.readAsDataURL(file);
  }

  const decimals = CURRENCIES[currency].decimals;
  const totalCost = num(cost);
  const tolerance = decimals === 0 ? 0.5 : 0.011 * Math.max(members.length, 1);

  const paidSum = useMemo(
    () => members.reduce((sum, m) => sum + num(paid[m.id]), 0),
    [members, paid],
  );

  const owed = useMemo(() => {
    const result: Record<string, number> = {};
    if (splitMode === "equal") {
      const selected = members.filter((m) => participants.includes(m.id));
      const shares = splitEqually(totalCost, selected.length, decimals);
      selected.forEach((m, i) => {
        result[m.id] = shares[i] ?? 0;
      });
    } else if (splitMode === "exact") {
      for (const m of members) {
        const value = num(exact[m.id]);
        if (value) result[m.id] = value;
      }
    } else if (splitMode === "shares") {
      const parts = splitByShares(
        totalCost,
        members.map((m) => num(shares[m.id])),
        decimals,
      );
      members.forEach((m, i) => {
        if (parts[i]) result[m.id] = parts[i];
      });
    } else {
      const factor = Math.pow(10, decimals);
      for (const m of members) {
        const pct = num(percent[m.id]);
        if (pct) result[m.id] = Math.round(((totalCost * pct) / 100) * factor) / factor;
      }
    }
    return result;
  }, [splitMode, members, participants, totalCost, decimals, exact, percent, shares]);
  const sharesTotal = members.reduce((s, m) => s + Math.max(0, num(shares[m.id])), 0);

  const owedSum = useMemo(() => Object.values(owed).reduce((sum, v) => sum + v, 0), [owed]);
  const percentSum = useMemo(
    () => members.reduce((sum, m) => sum + num(percent[m.id]), 0),
    [members, percent],
  );

  const issues: string[] = [];
  if (!description.trim()) issues.push("Add a description");
  if (totalCost <= 0) issues.push("Enter a cost greater than zero");
  if (!isPersonal && totalCost > 0 && Math.abs(paidSum - totalCost) > tolerance) {
    const diff = totalCost - paidSum;
    issues.push(
      diff > 0
        ? `${formatMoney(diff, currency)} of payments unassigned`
        : `Payments exceed the bill by ${formatMoney(-diff, currency)}`,
    );
  }
  if (!isPersonal && splitMode === "percent" && Math.abs(percentSum - 100) > 0.05) {
    issues.push(`Percentages total ${percentSum.toFixed(1)}% (need 100%)`);
  }
  if (!isPersonal && totalCost > 0 && Math.abs(owedSum - totalCost) > tolerance) {
    const diff = totalCost - owedSum;
    issues.push(
      diff > 0
        ? `${formatMoney(diff, currency)} of the split is unallocated`
        : `Split exceeds the bill by ${formatMoney(-diff, currency)}`,
    );
  }
  const balanced = issues.length === 0;

  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!balanced) return;
    // A personal expense is always paid and consumed 100% by the logger.
    const splits = isPersonal
      ? [{ memberId: currentUser.id, paidAmount: totalCost, owedAmount: totalCost }]
      : members
          .map((m) => ({
            memberId: m.id,
            paidAmount: num(paid[m.id]),
            owedAmount: owed[m.id] ?? 0,
          }))
          .filter((s) => s.paidAmount !== 0 || s.owedAmount !== 0);

    const offline = typeof navigator !== "undefined" && navigator.onLine === false;

    setSaving(true);
    try {
      await saveExpense({
        id: expense?.id ?? null,
        tripId: trip.id,
        description: description.trim(),
        category,
        date: new Date(`${date}T12:00:00`).toISOString(),
        originalCost: totalCost,
        originalCurrency: currency,
        splits,
        isPersonal,
        paymentMethod,
        locationName: locationName.trim() || null,
        latitude: coords.lat,
        longitude: coords.lon,
        receiptPath,
        receiptData,
      });
      toast.success(
        offline
          ? "Saved on this device — it will sync when you're back online"
          : expense
            ? "Expense updated"
            : "Expense added",
      );
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save that expense");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="inset-0 top-0 left-0 flex h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden border-0 p-0 md:top-1/2 md:left-1/2 md:h-auto md:max-h-[92vh] md:max-w-2xl md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg md:border">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-4 text-left sm:px-6">
          <DialogTitle className="font-display text-2xl">
            {expense ? "Edit expense" : "Add expense"}
          </DialogTitle>
          <DialogDescription>
            Amounts stay in the currency you enter. {trip.baseCurrency} totals are converted live.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:space-y-6 sm:px-6 sm:py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="exp-desc">Description</Label>
              <Input
                id="exp-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Dinner at the night market"
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => {
                    const CatIcon = CATEGORY_META[c].icon;
                    return (
                      <SelectItem key={c} value={c}>
                        <span className="flex items-center gap-2">
                          <CatIcon
                            className="size-4 shrink-0"
                            style={{ color: CATEGORY_META[c].color }}
                          />
                          {c}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="exp-date">Date</Label>
              <Input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exp-cost">Total cost</Label>
              <Input
                id="exp-cost"
                inputMode="decimal"
                className="tnum"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={(v) => setCurrency(v as CurrencyCode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_LIST.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.symbol} {c.code} — {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Paid with</Label>
              <Tabs
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
              >
                <TabsList className="w-full">
                  <TabsTrigger className="flex-1" value="card">
                    💳 Card
                  </TabsTrigger>
                  <TabsTrigger className="flex-1" value="cash">
                    💵 Cash
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <p className="text-xs text-muted-foreground">
                Cash spending comes out of that traveller&apos;s physical stash.
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="exp-location" className="flex flex-wrap items-center gap-2">
                <MapPin className="size-3.5 text-muted-foreground" aria-hidden />
                Place
                {detecting ? (
                  <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" aria-hidden />
                    finding you…
                  </span>
                ) : null}
                {coords.lat !== null && coords.lon !== null ? (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    📍 Ready for Map
                  </span>
                ) : null}
              </Label>
              <PlaceSearchInput
                id="exp-location"
                value={locationName}
                placeholder="Search a place, or type your own"
                onTextChange={(text) => {
                  setLocationName(text);
                  setCoords({ lat: null, lon: null });
                }}
                onSelect={(result) => {
                  setLocationName(result.label);
                  setCoords({ lat: result.latitude, lon: result.longitude });
                }}
                onClear={() => {
                  setLocationName("");
                  setCoords({ lat: null, lon: null });
                }}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Receipt</Label>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleReceiptFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
              {receiptPreview ? (
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
                  <img
                    src={receiptPreview}
                    alt="Receipt preview"
                    className="size-16 rounded-md object-cover"
                  />
                  <div className="min-w-0 flex-1 text-sm text-muted-foreground">
                    {receiptData ? "New photo ready to upload" : "Receipt attached"}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInput.current?.click()}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove receipt"
                    onClick={() => {
                      setReceiptData(null);
                      setReceiptPreview(null);
                      setReceiptPath(null);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start gap-2"
                  onClick={() => fileInput.current?.click()}
                >
                  <Camera className="size-4" aria-hidden />
                  Add a receipt photo
                </Button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Label
                  htmlFor="exp-personal"
                  className="flex items-center gap-1.5 text-sm font-semibold"
                >
                  <User className="size-4 text-muted-foreground" aria-hidden /> Personal expense
                  (only for me)
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Kept out of group debts — it stays yours alone.
                </p>
              </div>
              <Switch id="exp-personal" checked={isPersonal} onCheckedChange={setIsPersonal} />
            </div>
          </div>

          {isPersonal ? (
            <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
              You paid and consumed all of this one, so there is nothing to split.
            </div>
          ) : null}

          <section className={cn("space-y-3", isPersonal && "hidden")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Who paid</h3>
                <p className="text-xs text-muted-foreground">
                  One or more people can cover the bill.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPaid({ [currentUser.id]: cost })}
              >
                {currentUser.name.split(" ")[0]} paid it all
              </Button>
            </div>
            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-3">
                  <MemberAvatar member={m} />
                  <span className="flex-1 truncate text-sm">{m.name}</span>
                  <Input
                    inputMode="decimal"
                    className="tnum w-32 text-right"
                    placeholder="0.00"
                    value={paid[m.id] ?? ""}
                    onChange={(e) => setPaid((prev) => ({ ...prev, [m.id]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground tnum">
              Paid so far: {formatMoney(paidSum, currency)} of {formatMoney(totalCost, currency)}
            </p>
          </section>

          <section className={cn("space-y-3", isPersonal && "hidden")}>
            <h3 className="text-sm font-semibold">How to split</h3>
            <Tabs value={splitMode} onValueChange={(v) => setSplitMode(v as SplitMode)}>
              <TabsList className="w-full">
                <TabsTrigger className="flex-1" value="equal">
                  Equal
                </TabsTrigger>
                <TabsTrigger className="flex-1" value="exact">
                  Exact amounts
                </TabsTrigger>
                <TabsTrigger className="flex-1" value="percent">
                  Percentage
                </TabsTrigger>
                <TabsTrigger className="flex-1" value="shares">
                  Shares
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-3">
                  {splitMode === "equal" ? (
                    <Checkbox
                      checked={participants.includes(m.id)}
                      onCheckedChange={(checked) =>
                        setParticipants((prev) =>
                          checked
                            ? [...new Set([...prev, m.id])]
                            : prev.filter((id) => id !== m.id),
                        )
                      }
                      aria-label={`Include ${m.name}`}
                    />
                  ) : null}
                  <MemberAvatar member={m} />
                  <span className="flex-1 truncate text-sm">{m.name}</span>
                  {splitMode === "exact" ? (
                    <Input
                      inputMode="decimal"
                      className="tnum w-32 text-right"
                      placeholder="0.00"
                      value={exact[m.id] ?? ""}
                      onChange={(e) => setExact((prev) => ({ ...prev, [m.id]: e.target.value }))}
                    />
                  ) : splitMode === "shares" ? (
                    <div className="flex items-center gap-2">
                      <span className="hidden w-20 text-right text-xs tnum text-muted-foreground sm:inline">
                        {owed[m.id] ? formatMoney(owed[m.id] ?? 0, currency) : ""}
                      </span>
                      <Input
                        inputMode="decimal"
                        className="tnum w-20 text-right"
                        placeholder="0"
                        aria-label={`Shares for ${m.name}`}
                        value={shares[m.id] ?? ""}
                        onChange={(e) =>
                          setShares((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                      />
                      <span className="w-12 text-xs tnum text-muted-foreground">
                        {num(shares[m.id]) > 0 ? `${num(shares[m.id])}/${sharesTotal}` : "share"}
                      </span>
                    </div>
                  ) : splitMode === "percent" ? (
                    <div className="flex items-center gap-1">
                      <Input
                        inputMode="decimal"
                        className="tnum w-24 text-right"
                        placeholder="0"
                        value={percent[m.id] ?? ""}
                        onChange={(e) =>
                          setPercent((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  ) : (
                    <span className="w-32 text-right text-sm tnum text-muted-foreground">
                      {formatMoney(owed[m.id] ?? 0, currency)}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {splitMode !== "equal" ? (
              <p className="text-xs text-muted-foreground tnum">
                Split so far: {formatMoney(owedSum, currency)} of {formatMoney(totalCost, currency)}
                {splitMode === "percent" ? ` · ${percentSum.toFixed(1)}%` : ""}
              </p>
            ) : null}
          </section>

          <div
            className={cn(
              "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
              balanced
                ? "border-positive/40 bg-positive/10 text-positive"
                : "border-accent/40 bg-accent/10 text-accent",
            )}
          >
            {balanced ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div>
              {balanced ? (
                <span>This expense is balanced and ready to save.</span>
              ) : (
                <ul className="space-y-0.5">
                  {issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 flex-row gap-2 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="flex-1 sm:flex-none" onClick={handleSave} disabled={!balanced}>
            {expense ? "Save changes" : "Add expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
