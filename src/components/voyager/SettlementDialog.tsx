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
import type { Settlement } from "@/lib/voyager/types";

/** Record or edit a settlement between two travellers. */
export function SettlementDialog({
  open,
  onOpenChange,
  settlement,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = record a new settlement */
  settlement: Settlement | null;
}) {
  const { trip, currentUser, updateSettlement, settleDebt } = useVoyagerTrip();
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (settlement) {
      setFromId(settlement.fromId);
      setToId(settlement.toId);
      setAmount(String(settlement.amount));
      setDate(settlement.settledAt.slice(0, 10));
      setNote(settlement.note ?? "");
    } else {
      setFromId(currentUser.id);
      setToId("");
      setAmount("");
      setDate(new Date().toISOString().slice(0, 10));
      setNote("");
    }
  }, [open, settlement, currentUser.id]);

  async function save() {
    const value = Number(amount.replace(/,/g, ""));
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter an amount greater than zero");
      return;
    }
    if (!fromId || !toId || fromId === toId) {
      toast.error("Pick two different travellers");
      return;
    }
    setSaving(true);
    try {
      const settledAt = new Date(`${date}T12:00:00`).toISOString();
      if (settlement) {
        await updateSettlement({
          settlementId: settlement.id,
          fromId,
          toId,
          amount: value,
          settledAt,
          note: note.trim() || null,
        });
        toast.success("Settlement updated");
      } else {
        await settleDebt({ fromId, toId, amount: value, settledAt, note: note.trim() || null });
        toast.success("Settlement recorded");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the settlement");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{settlement ? "Edit settlement" : "Record settlement"}</DialogTitle>
          <DialogDescription>
            Settlements move money between travellers and never count as voyage spending.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Paid by</Label>
              <Select value={fromId} onValueChange={setFromId}>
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
            <div className="space-y-2">
              <Label>Paid to</Label>
              <Select value={toId} onValueChange={setToId}>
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
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="settlement-amount">Amount ({trip.baseCurrency})</Label>
              <Input
                id="settlement-amount"
                inputMode="decimal"
                className="tnum"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settlement-date">Date</Label>
              <Input
                id="settlement-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="settlement-note">Note (optional)</Label>
            <Input
              id="settlement-note"
              placeholder="e.g. bank transfer"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : settlement ? "Save changes" : "Record settlement"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
