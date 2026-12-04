import { useState } from "react";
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
import { useVoyager } from "@/lib/voyager/store";
import { CURRENCY_LIST } from "@/lib/voyager/currencies";
import type { CurrencyCode } from "@/lib/voyager/types";

export function NewTripDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { createTrip, currentUser } = useVoyager();
  const today = new Date().toISOString().slice(0, 10);
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>("USD");
  const [adminName, setAdminName] = useState(currentUser?.name ?? "");

  const valid = name.trim() && adminName.trim() && startDate <= endDate;

  async function handleCreate() {
    if (!valid) return;
    await createTrip({
      name: name.trim(),
      destination: destination.trim() || name.trim(),
      startDate,
      endDate,
      baseCurrency,
      adminName: adminName.trim(),
    });
    toast.success(`Voyage "${name.trim()}" created`);
    setName("");
    setDestination("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">New voyage</DialogTitle>
          <DialogDescription>
            Start a fresh ledger. You'll be the admin and can add travel companions afterwards.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
             <Label htmlFor="new-name">Voyage name</Label>
            <Input
              id="new-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Japan in autumn"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="new-dest">Destination</Label>
            <Input
              id="new-dest"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Tokyo → Kyoto"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-start">Start date</Label>
            <Input
              id="new-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-end">End date</Label>
            <Input
              id="new-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Base currency</Label>
            <Select value={baseCurrency} onValueChange={(v) => setBaseCurrency(v as CurrencyCode)}>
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
            <Label htmlFor="new-admin">Your name</Label>
            <Input
              id="new-admin"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!valid}>
            Create voyage
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
