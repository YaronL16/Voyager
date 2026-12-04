import { useEffect, useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Switch } from "@/components/ui/switch";
import { MemberAvatar } from "./MemberAvatar";

import { useVoyagerTrip } from "@/lib/voyager/store";
import { CURRENCY_LIST } from "@/lib/voyager/currencies";
import type { CurrencyCode } from "@/lib/voyager/types";

export function TripSettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    trip,
    expenses,
    updateTrip,
    addMember,
    removeMember,
    deleteTrip,
    isAdmin,
    currentUser,
    setPersonalBudget,
  } = useVoyagerTrip();
  const [newMember, setNewMember] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [globalBudget, setGlobalBudget] = useState("");
  const [myBudget, setMyBudget] = useState("");

  useEffect(() => {
    if (!open) return;
    setGlobalBudget(trip.globalBudget != null ? String(trip.globalBudget) : "");
    setMyBudget(currentUser.personalBudget != null ? String(currentUser.personalBudget) : "");
  }, [open, trip.globalBudget, currentUser.personalBudget]);

  function parseBudget(value: string): number | null {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number.parseFloat(trimmed.replace(",", "."));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  async function saveGlobalBudget() {
    const amount = parseBudget(globalBudget);
    await updateTrip(trip.id, { globalBudget: amount });
    toast.success(amount === null ? "Group budget removed" : "Group budget saved");
  }

  async function saveMyBudget() {
    const amount = parseBudget(myBudget);
    try {
      await setPersonalBudget(amount);
      toast.success(amount === null ? "Your budget was removed" : "Your private budget was saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save your budget");
    }
  }

  async function handleDeleteTrip() {
    setDeleting(true);
    try {
      const name = trip.name;
      await deleteTrip(trip.id);
      onOpenChange(false);
      toast.success(`"${name}" and everything in it was deleted`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete this voyage");
    } finally {
      setDeleting(false);
    }
  }

  function handleAddMember() {
    const name = newMember.trim();
    if (!name) return;
    addMember(trip.id, name);
    setNewMember("");
    toast.success(`${name} added to the voyage`);
  }

  function handleRemove(memberId: string, name: string) {
    const involved = expenses.some((e) =>
      e.splits.some((s) => s.memberId === memberId && (s.paidAmount || s.owedAmount)),
    );
    removeMember(trip.id, memberId);
    toast.success(
      involved ? `${name} removed — their shares were cleared from expenses` : `${name} removed`,
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">Voyage settings</DialogTitle>
          <DialogDescription>
            {isAdmin
              ? "You're the voyage admin — you can rename the voyage, change its base currency and manage members."
              : "Only the voyage admin can change these settings."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
               <Label htmlFor="trip-name">Voyage name</Label>
              <Input
                id="trip-name"
                value={trip.name}
                disabled={!isAdmin}
                onChange={(e) => updateTrip(trip.id, { name: e.target.value })}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="trip-dest">Destination</Label>
              <Input
                id="trip-dest"
                value={trip.destination}
                disabled={!isAdmin}
                onChange={(e) => updateTrip(trip.id, { destination: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trip-start">Start date</Label>
              <Input
                id="trip-start"
                type="date"
                value={trip.startDate}
                disabled={!isAdmin}
                onChange={(e) => updateTrip(trip.id, { startDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="trip-end">End date</Label>
              <Input
                id="trip-end"
                type="date"
                value={trip.endDate}
                disabled={!isAdmin}
                onChange={(e) => updateTrip(trip.id, { endDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Base currency</Label>
              <Select
                value={trip.baseCurrency}
                disabled={!isAdmin}
                onValueChange={(v) => updateTrip(trip.id, { baseCurrency: v as CurrencyCode })}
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
          </div>

          <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
            <h3 className="text-sm font-semibold">Budgets (optional)</h3>
            {isAdmin ? (
              <div className="space-y-2">
                 <Label htmlFor="trip-budget">Group voyage budget ({trip.baseCurrency})</Label>
                <div className="flex gap-2">
                  <Input
                    id="trip-budget"
                    inputMode="decimal"
                    className="tnum"
                    placeholder="Leave empty for no budget"
                    value={globalBudget}
                    onChange={(e) => setGlobalBudget(e.target.value)}
                  />
                  <Button variant="outline" onClick={saveGlobalBudget}>
                    Save
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Everyone on the voyage can see how the group is tracking against this.
                </p>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="my-budget">Your personal budget ({trip.baseCurrency})</Label>
              <div className="flex gap-2">
                <Input
                  id="my-budget"
                  inputMode="decimal"
                  className="tnum"
                  placeholder="Leave empty for no budget"
                  value={myBudget}
                  onChange={(e) => setMyBudget(e.target.value)}
                />
                <Button variant="outline" onClick={saveMyBudget}>
                  Save
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Private to you — nobody else on the voyage can see this.
              </p>
            </div>
          </div>

          {isAdmin ? (
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
              <h3 className="text-sm font-semibold">Debts &amp; settlements</h3>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Label htmlFor="simplify-debts">Simplify group debts</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Keeps the number of transfers as low as possible. Turn it off so everyone
                    settles only with the people who actually covered them.
                  </p>
                </div>
                <Switch
                  id="simplify-debts"
                  checked={trip.simplifyDebts !== false}
                  onCheckedChange={(checked) => updateTrip(trip.id, { simplifyDebts: checked })}
                />
              </div>
            </div>
          ) : null}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Members ({trip.members.length})</h3>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {trip.members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-3 py-2">
                  <MemberAvatar member={m} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.name}</p>
                    <p className="text-xs capitalize text-muted-foreground">{m.role}</p>
                  </div>
                  {isAdmin && m.id !== trip.adminId ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => handleRemove(m.id, m.name)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {isAdmin ? (
              <div className="flex gap-2">
                <Input
                  value={newMember}
                  placeholder="Add someone by name"
                  onChange={(e) => setNewMember(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddMember();
                  }}
                />
                <Button onClick={handleAddMember} disabled={!newMember.trim()}>
                  <UserPlus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            ) : null}
          </div>

          {isAdmin ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
              <h3 className="font-display text-xl">Delete this voyage</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                 Removes the voyage, its {expenses.length} expense
                {expenses.length === 1 ? "" : "s"}, members and settlements for everyone. This
                can&apos;t be undone.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" className="mt-3" disabled={deleting}>
                    <Trash2 className="h-4 w-4" />
                    Delete voyage
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete &ldquo;{trip.name}&rdquo;?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Everyone on this voyage will lose the ledger, all expenses and settlement
                      history. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep the voyage</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteTrip}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Delete voyage
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
