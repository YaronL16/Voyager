import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Loader2 } from "lucide-react";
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
import { setMyFullName } from "@/lib/voyager/profile.functions";
import { formatShortName } from "@/lib/voyager/name";

export function NameSetupDialog({
  suggestedName,
  onDone,
}: {
  suggestedName: string;
  onDone: () => void;
}) {
  const [value, setValue] = useState(suggestedName);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const save = useServerFn(setMyFullName);

  const mutation = useMutation({
    mutationFn: (fullName: string) => save({ data: { fullName } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onDone();
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "Something went wrong — please try again");
    },
  });

  const trimmed = value.trim();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (trimmed.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    setError(null);
    mutation.mutate(trimmed);
  }

  return (
    <Dialog open>
      <DialogContent
        className="sm:max-w-md [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">Welcome to Voyager 🌍</DialogTitle>
          <DialogDescription>
            Confirm your name so your travel group recognizes you on expenses and balances.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="setup-name">Full name</Label>
            <Input
              id="setup-name"
              value={value}
              autoFocus
              autoComplete="name"
              placeholder="e.g., Alex Johnson"
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError(null);
              }}
            />
            <p className="text-xs text-muted-foreground">
              Displayed in ledger as:{" "}
              <span className="font-medium text-foreground">{formatShortName(value)}</span>
            </p>
          </div>

          {error ? (
            <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Confirm &amp; Continue
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
