import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileUp, Loader2, Upload } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useVoyagerTrip } from "@/lib/voyager/store";
import { addMember as addMemberFn } from "@/lib/voyager/trips.functions";
import {
  buildImportPlan,
  matchMemberByName,
  parseSplitwiseCsv,
  type ImportPlan,
  type ParsedSplitwiseFile,
} from "@/lib/voyager/splitwise";
import { formatMoneyWithCode } from "@/lib/voyager/currencies";

const ADD_NEW = "__add_new__";
const IGNORE = "__ignore__";

export function SplitwiseImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { trip, expenses, saveExpense, refresh } = useVoyagerTrip();
  const callAddMember = useServerFn(addMemberFn);
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [parsed, setParsed] = useState<ParsedSplitwiseFile | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [payerId, setPayerId] = useState<string>("");
  const [splitAll, setSplitAll] = useState(true);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);

  function reset() {
    setParsed(null);
    setChoices({});
    setPayerId("");
    setSplitAll(true);
    setSaving(false);
    setProgress(0);
    setDragging(false);
  }

  function close(next: boolean) {
    if (!next) reset();
    onOpenChange(next);
  }

  async function handleFile(file: File) {
    try {
      const text = await file.text();
      const result = parseSplitwiseCsv(text);
      if (result.rows.length === 0) {
        toast.error(
          "No expense rows were found — each row needs a date and an amount above zero.",
        );
        return;
      }
      const initial: Record<string, string> = {};
      for (const name of result.memberNames) {
        const match = matchMemberByName(name, trip.members);
        initial[name] = match ? match.id : ADD_NEW;
      }
      setParsed(result);
      setChoices(initial);
      if (!result.hasMemberColumns) setPayerId(trip.members[0]?.id ?? "");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't read that file");
    }
  }

  const unmatched = useMemo(
    () => (parsed ? parsed.memberNames.filter((n) => !matchMemberByName(n, trip.members)) : []),
    [parsed, trip.members],
  );

  const fallback = useMemo(() => {
    if (!parsed || parsed.hasMemberColumns || !payerId) return null;
    return {
      payerId,
      participantIds: splitAll ? trip.members.map((m) => m.id) : [payerId],
    };
  }, [parsed, payerId, splitAll, trip.members]);

  // Preview uses existing members only; columns set to "add new" get a
  // placeholder id so the row/split preview stays representative.
  const plan: ImportPlan | null = useMemo(() => {
    if (!parsed) return null;
    const mapping: Record<string, string | null> = {};
    for (const name of parsed.memberNames) {
      const choice = choices[name] ?? IGNORE;
      mapping[name] = choice === IGNORE ? null : choice === ADD_NEW ? `new:${name}` : choice;
    }
    return buildImportPlan({
      rows: parsed.rows,
      memberNames: parsed.memberNames,
      mapping,
      existing: expenses,
      baseCurrency: trip.baseCurrency,
      fallback,
    });
  }, [parsed, choices, expenses, trip.baseCurrency, fallback]);

  async function handleImport() {
    if (!parsed || !plan) return;
    setSaving(true);
    setProgress(0);
    try {
      // Create any brand-new travellers first so their shares can be attached.
      const mapping: Record<string, string | null> = {};
      for (const name of parsed.memberNames) {
        const choice = choices[name] ?? IGNORE;
        if (choice === IGNORE) {
          mapping[name] = null;
        } else if (choice === ADD_NEW) {
          const created = await callAddMember({ data: { tripId: trip.id, name: name.trim() } });
          mapping[name] = created.memberId;
        } else {
          mapping[name] = choice;
        }
      }

      const finalPlan = buildImportPlan({
        rows: parsed.rows,
        memberNames: parsed.memberNames,
        mapping,
        existing: expenses,
        baseCurrency: trip.baseCurrency,
        fallback,
      });

      for (const draft of finalPlan.drafts) {
        await saveExpense({
          id: null,
          tripId: trip.id,
          description: draft.description,
          category: draft.category,
          date: draft.date,
          originalCost: draft.originalCost,
          originalCurrency: draft.originalCurrency,
          splits: draft.splits,
        });
        setProgress((p) => p + 1);
      }

      await refresh();
      toast.success(
        `Imported ${finalPlan.drafts.length} expense${finalPlan.drafts.length === 1 ? "" : "s"}` +
          (finalPlan.duplicates > 0 ? ` · skipped ${finalPlan.duplicates} already here` : ""),
      );
      close(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed");
      setSaving(false);
    }
  }

  const blocked =
    unmatched.some((n) => !choices[n]) || (parsed ? !parsed.hasMemberColumns && !payerId : false);

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">Import CSV</DialogTitle>
          <DialogDescription>
            Drop a Splitwise compatible CSV here. Expenses already in this voyage are skipped
            automatically.
          </DialogDescription>
        </DialogHeader>

        {!parsed ? (
          <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border px-6 py-12 text-center transition-colors",
              dragging && "border-primary bg-primary/5",
            )}
          >
            <FileUp className="h-8 w-8 text-muted-foreground" />
            <div>
              <p className="font-medium">Drag your CSV here</p>
              <p className="text-sm text-muted-foreground">or choose a file from your device</p>
            </div>
            <Button variant="outline" onClick={() => inputRef.current?.click()}>
              <Upload className="h-4 w-4" /> Choose file
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = "";
              }}
            />
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm">
            <p className="font-medium">Your file needs these columns</p>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              <li>
                <span className="font-medium text-foreground">Date</span> — when the expense
                happened (for example 2026-04-18)
              </li>
              <li>
                <span className="font-medium text-foreground">Description</span> — what it was for
              </li>
              <li>
                <span className="font-medium text-foreground">Category</span> — optional, anything
                unknown becomes Other
              </li>
              <li>
                <span className="font-medium text-foreground">Cost</span> — the total amount
              </li>
              <li>
                <span className="font-medium text-foreground">Currency</span> — a three-letter code
                such as USD or EUR
              </li>
              <li>
                <span className="font-medium text-foreground">One column per traveller</span> —
                optional. Named after each person, with a positive number for what they paid and a
                negative number for their share. Without these columns you&apos;ll pick who paid and
                the cost is split evenly.
              </li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Column names are flexible — &quot;Item description&quot;, &quot;Amount&quot; and
              amounts with currency symbols like ₪2,244.00 all work. A final &quot;Total
              balance&quot; summary row is ignored.
            </p>
          </div>
          </div>
        ) : (
          <div className="space-y-5">
            {!parsed.hasMemberColumns ? (
              <div className="space-y-3 rounded-lg border border-border p-4">
                <div>
                  <h3 className="text-sm font-semibold">Who paid for these?</h3>
                  <p className="text-xs text-muted-foreground">
                    This file doesn&apos;t say who paid, so pick one person for every row.
                  </p>
                </div>
                <Select value={payerId} onValueChange={setPayerId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a traveller" />
                  </SelectTrigger>
                  <SelectContent>
                    {trip.members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={splitAll ? "all" : "payer"}
                  onValueChange={(v) => setSplitAll(v === "all")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Split evenly between everyone on the voyage</SelectItem>
                    <SelectItem value="payer">Personal — only the payer owes it</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            {unmatched.length > 0 ? (
              <div className="space-y-3 rounded-lg border border-border p-4">
                <div>
                  <h3 className="text-sm font-semibold">Who are these people?</h3>
                  <p className="text-xs text-muted-foreground">
                     These names from the file aren&apos;t on this voyage yet.
                  </p>
                </div>
                {unmatched.map((name) => (
                  <div key={name} className="flex flex-wrap items-center gap-2">
                    <span className="min-w-28 text-sm font-medium">{name}</span>
                    <Select
                      value={choices[name] ?? ADD_NEW}
                      onValueChange={(v) => setChoices((c) => ({ ...c, [name]: v }))}
                    >
                      <SelectTrigger className="min-w-52 flex-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ADD_NEW}>Add as a new traveller</SelectItem>
                        <SelectItem value={IGNORE}>Leave them out</SelectItem>
                        {trip.members.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            Same person as {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="grid gap-2 sm:grid-cols-3">
              <Stat label="Ready to import" value={String(plan?.drafts.length ?? 0)} />
              <Stat label="Already here" value={String(plan?.duplicates ?? 0)} />
              <Stat label="Summary rows skipped" value={String(parsed.skipped)} />
            </div>

            {plan && plan.currencyFallbacks > 0 ? (
              <p className="text-xs text-muted-foreground">
                {plan.currencyFallbacks} row{plan.currencyFallbacks === 1 ? "" : "s"} used a currency
                Voyager doesn&apos;t support yet — they&apos;ll be saved in {trip.baseCurrency}.
              </p>
            ) : null}

            {plan && plan.drafts.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Description</th>
                      <th className="px-3 py-2 font-medium">Category</th>
                      <th className="px-3 py-2 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.drafts.slice(0, 8).map((d, i) => (
                      <tr key={`${d.date}-${d.description}-${i}`} className="border-t border-border">
                        <td className="whitespace-nowrap px-3 py-2 tnum">{d.date}</td>
                        <td className="max-w-56 truncate px-3 py-2">{d.description}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                          {d.category}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tnum">
                          {formatMoneyWithCode(d.originalCost, d.originalCurrency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {plan.drafts.length > 8 ? (
                  <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                    + {plan.drafts.length - 8} more
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nothing new to add — every row in this file is already in the ledger.
              </p>
            )}
          </div>
        )}

        {parsed ? (
          <DialogFooter>
            <Button variant="ghost" onClick={reset} disabled={saving}>
              Choose another file
            </Button>
            <Button
              onClick={handleImport}
              disabled={saving || blocked || (plan?.drafts.length ?? 0) === 0}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Importing {progress}/
                  {plan?.drafts.length ?? 0}
                </>
              ) : (
                <>Import {plan?.drafts.length ?? 0} expenses</>
              )}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-display text-xl tnum">{value}</p>
    </div>
  );
}
