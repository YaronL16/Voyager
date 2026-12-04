import { useEffect, useState } from "react";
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
import { useVoyagerTrip } from "@/lib/voyager/store";
import { formatShortName } from "@/lib/voyager/name";
import { CURRENCY_LIST } from "@/lib/voyager/currencies";
import type { CashWithdrawal, CurrencyCode } from "@/lib/voyager/types";

const num = (value: string) => {
  const parsed = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};

export function CashWithdrawalDialog({
  open,
  onOpenChange,
  withdrawal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  withdrawal?: CashWithdrawal | null;
}) {
  const { trip, currentUser, addWithdrawal } = useVoyagerTrip();
  const [memberId, setMemberId] = useState(currentUser.id);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(trip.baseCurrency);
  const [charged, setCharged] = useState("");
  const [chargedCurrency, setChargedCurrency] = useState<CurrencyCode>(trip.baseCurrency);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = Boolean(withdrawal);

  useEffect(() => {
    if (!open) return;
    if (withdrawal) {
      setMemberId(withdrawal.memberId);
      setAmount(String(withdrawal.amount));
      setCurrency(withdrawal.currency);
      setCharged(withdrawal.chargedAmount ? String(withdrawal.chargedAmount) : "");
      setChargedCurrency(withdrawal.chargedCurrency ?? trip.baseCurrency);
      setDate(withdrawal.occurredAt.slice(0, 10));
      setNote(withdrawal.note ?? "");
      return;
    }
    setMemberId(currentUser.id);
    setAmount("");
    setCurrency(trip.baseCurrency);
    setCharged("");
    setChargedCurrency(trip.baseCurrency);
    setDate(new Date().toISOString().slice(0, 10));
    setNote("");
  }, [open, currentUser.id, trip.baseCurrency, withdrawal]);

  const cashAmount = num(amount);
  const ready = cashAmount > 0;

  async function handleSave() {
    if (!ready) return;
    setSaving(true);
    try {
      await addWithdrawal({
        id: withdrawal?.id ?? null,
        memberId,
        amount: cashAmount,
        currency,
        chargedAmount: num(charged),
        chargedCurrency,
        occurredAt: new Date(`${date}T12:00:00`).toISOString(),
        note: note.trim() || null,
      });
      toast.success(editing ? "Withdrawal updated" : "Cash added to the stash");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't record that withdrawal");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="inset-0 top-0 left-0 flex h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden border-0 p-0 md:top-1/2 md:left-1/2 md:h-auto md:max-h-[92vh] md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:gap-4 md:rounded-lg md:border md:p-6">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-4 text-left sm:border-0 sm:p-0">
          <DialogTitle className="font-display text-2xl">
            {editing ? "Edit cash withdrawal" : "Log cash withdrawal"}
          </DialogTitle>
          <DialogDescription>
             This isn&apos;t voyage spending — it just moves money into someone&apos;s pocket.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:p-0">
          <div className="space-y-2">
            <Label>Who took out the cash</Label>
            <Select value={memberId} onValueChange={setMemberId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {trip.members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {formatShortName(m.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cash-amount">Cash received</Label>
              <Input
                id="cash-amount"
                inputMode="decimal"
                className="tnum"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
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
            <div className="space-y-2">
              <Label htmlFor="cash-charged">Charged to card</Label>
              <Input
                id="cash-charged"
                inputMode="decimal"
                className="tnum"
                placeholder="0.00"
                value={charged}
                onChange={(e) => setCharged(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Charged currency</Label>
              <Select
                value={chargedCurrency}
                onValueChange={(v) => setChargedCurrency(v as CurrencyCode)}
              >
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
            <div className="space-y-2">
              <Label htmlFor="cash-date">Date</Label>
              <Input
                id="cash-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cash-note">Note (optional)</Label>
            <Input
              id="cash-note"
              placeholder="ATM at the airport"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="shrink-0 flex-row gap-2 border-t border-border bg-background px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:border-0 sm:p-0">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="flex-1 sm:flex-none" onClick={handleSave} disabled={!ready || saving}>
            {editing ? "Save changes" : "Add to stash"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
