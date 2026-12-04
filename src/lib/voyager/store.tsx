import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useExchangeRates, type RatesState } from "./rates";
import {
  enqueueExpense,
  readQueue,
  removeFromQueue,
  useOnlineStatus,
  writeQueue,
  type QueuedExpense,
} from "./offline";
import { uploadReceipt as uploadReceiptFn } from "./receipts.functions";
import {
  addMember as addMemberFn,
  addSettlement as addSettlementFn,
  clearSettlements as clearSettlementsFn,
  createTrip as createTripFn,
  deleteCashWithdrawal as deleteCashWithdrawalFn,
  deleteExpense as deleteExpenseFn,
  deleteSettlement as deleteSettlementFn,
  deleteTrip as deleteTripFn,
  fetchSnapshot,
  regenerateInvite as regenerateInviteFn,
  removeMember as removeMemberFn,
  saveCashWithdrawal as saveCashWithdrawalFn,
  saveExpense as saveExpenseFn,
  setPersonalBudget as setPersonalBudgetFn,
  updateSettlement as updateSettlementFn,
  updateTrip as updateTripFn,
  type TripWithMeta,
  type VoyagerSnapshot,
} from "./trips.functions";
import type {
  CashWithdrawal,
  Category,
  CurrencyCode,
  Expense,
  Member,
  PaymentMethod,
  Settlement,
  Split,
} from "./types";

const ACTIVE_TRIP_KEY = "voyager_active_trip";
export const SNAPSHOT_KEY = ["voyager", "snapshot"] as const;

export interface ExpenseInput {
  id: string | null;
  tripId: string;
  description: string;
  category: Category;
  date: string;
  originalCost: number;
  originalCurrency: CurrencyCode;
  splits: Split[];
  isPersonal?: boolean;
  paymentMethod?: PaymentMethod;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  /** Already-uploaded receipt path (kept when editing). */
  receiptPath?: string | null;
  /** New receipt image as a base64 data URL, uploaded on save (or on sync). */
  receiptData?: string | null;
}

interface VoyagerContextValue {
  loading: boolean;
  trips: TripWithMeta[];
  trip: TripWithMeta | null;
  expenses: Expense[];
  settlements: Settlement[];
  withdrawals: CashWithdrawal[];
  currentUser: Member | null;
  isAdmin: boolean;
  online: boolean;
  pendingSyncCount: number;
  rates: RatesState["rates"];
  ratesLastFetched: number | null;
  ratesStatus: RatesState["status"];
  refreshRates: () => Promise<boolean>;
  setActiveTrip: (tripId: string) => void;
  refresh: () => Promise<void>;
  createTrip: (input: {
    name: string;
    destination: string;
    startDate: string;
    endDate: string;
    baseCurrency: CurrencyCode;
    adminName: string;
  }) => Promise<void>;
  updateTrip: (
    tripId: string,
    patch: {
      name?: string;
      destination?: string;
      startDate?: string;
      endDate?: string;
      baseCurrency?: CurrencyCode;
      globalBudget?: number | null;
      simplifyDebts?: boolean;
    },
  ) => Promise<void>;
  deleteTrip: (tripId: string) => Promise<void>;
  setPersonalBudget: (budget: number | null) => Promise<void>;
  addWithdrawal: (input: {
    id?: string | null;
    memberId: string;
    amount: number;
    currency: CurrencyCode;
    chargedAmount: number;
    chargedCurrency?: CurrencyCode | null;
    occurredAt: string;
    note?: string | null;
  }) => Promise<void>;
  deleteWithdrawal: (withdrawalId: string) => Promise<void>;
  addMember: (tripId: string, name: string) => Promise<void>;
  removeMember: (tripId: string, memberId: string) => Promise<void>;
  saveExpense: (expense: ExpenseInput) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  settleDebt: (input: {
    fromId: string;
    toId: string;
    amount: number;
    settledAt?: string;
    note?: string | null;
  }) => Promise<void>;
  updateSettlement: (input: {
    settlementId: string;
    fromId?: string;
    toId?: string;
    amount?: number;
    settledAt?: string;
    note?: string | null;
  }) => Promise<void>;
  deleteSettlement: (settlementId: string) => Promise<void>;
  unsettleAll: () => Promise<void>;
  regenerateInvite: (tripId: string) => Promise<string>;
}

// Keep a single context instance even if this module gets duplicated by
// hot-reload / route code-splitting, otherwise consumers see an empty context.
const CONTEXT_KEY = "__voyager_context__";
const globalStore = globalThis as typeof globalThis & {
  [CONTEXT_KEY]?: React.Context<VoyagerContextValue | null>;
};
const VoyagerContext =
  globalStore[CONTEXT_KEY] ??
  (globalStore[CONTEXT_KEY] = createContext<VoyagerContextValue | null>(null));

const EMPTY: VoyagerSnapshot = {
  trips: [],
  expenses: [],
  settlements: [],
  withdrawals: [],
};

function queuedToExpense(entry: QueuedExpense): Expense {
  return {
    id: entry.id ?? `pending:${entry.clientId}`,
    tripId: entry.tripId,
    description: entry.description,
    category: entry.category,
    date: entry.date,
    originalCost: entry.originalCost,
    originalCurrency: entry.originalCurrency,
    splits: entry.splits,
    isPersonal: entry.isPersonal,
    paymentMethod: entry.paymentMethod,
    locationName: entry.locationName,
    latitude: entry.latitude,
    longitude: entry.longitude,
    receiptPath: entry.receiptPath,
    receiptUrl: entry.receiptData ?? null,
    pendingSync: true,
    clientId: entry.clientId,
  };
}

const CACHED_SNAPSHOT_KEY = "voyager_snapshot_cache";

/** Last voyage data seen on this device, so the app opens with no connection. */
function readCachedSnapshot(): VoyagerSnapshot | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(CACHED_SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as VoyagerSnapshot) : undefined;
  } catch {
    return undefined;
  }
}

function writeCachedSnapshot(snapshot: VoyagerSnapshot): void {
  try {
    window.localStorage.setItem(CACHED_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    /* storage full or blocked */
  }
}

export function VoyagerProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const ratesState = useExchangeRates();
  const loadSnapshot = useServerFn(fetchSnapshot);
  const online = useOnlineStatus();

  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueuedExpense[]>([]);

  useEffect(() => {
    const stored = window.localStorage.getItem(ACTIVE_TRIP_KEY);
    if (stored) setActiveTripId(stored);
    setQueue(readQueue());
  }, []);

  const query = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: () => loadSnapshot(),
    networkMode: "offlineFirst",
    initialData: readCachedSnapshot,
    initialDataUpdatedAt: 0,
  });

  useEffect(() => {
    if (query.data && query.dataUpdatedAt > 0) writeCachedSnapshot(query.data);
  }, [query.data, query.dataUpdatedAt]);

  const snapshot = query.data ?? EMPTY;

  const trip = useMemo(() => {
    if (snapshot.trips.length === 0) return null;
    return snapshot.trips.find((t) => t.id === activeTripId) ?? snapshot.trips[0]!;
  }, [snapshot.trips, activeTripId]);

  const expenses = useMemo(() => {
    if (!trip) return [];
    const queuedForTrip = queue.filter((q) => q.tripId === trip.id);
    const queuedEditIds = new Set(queuedForTrip.map((q) => q.id).filter(Boolean) as string[]);
    const remote = snapshot.expenses.filter(
      (e) => e.tripId === trip.id && !queuedEditIds.has(e.id),
    );
    return [...remote, ...queuedForTrip.map(queuedToExpense)].sort((a, b) =>
      b.date.localeCompare(a.date),
    );
  }, [snapshot.expenses, trip, queue]);

  const settlements = useMemo(
    () => (trip ? snapshot.settlements.filter((s) => s.tripId === trip.id) : []),
    [snapshot.settlements, trip],
  );

  const withdrawals = useMemo(
    () => (trip ? snapshot.withdrawals.filter((w) => w.tripId === trip.id) : []),
    [snapshot.withdrawals, trip],
  );

  const currentUser = useMemo(() => {
    if (!trip) return null;
    return trip.members.find((m) => m.id === trip.myMemberId) ?? trip.members[0] ?? null;
  }, [trip]);

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: SNAPSHOT_KEY });
  }, [queryClient]);

  const setActiveTrip = useCallback((tripId: string) => {
    setActiveTripId(tripId);
    try {
      window.localStorage.setItem(ACTIVE_TRIP_KEY, tripId);
    } catch {
      /* ignore private-mode storage errors */
    }
  }, []);

  const callCreateTrip = useServerFn(createTripFn);
  const callUpdateTrip = useServerFn(updateTripFn);
  const callAddMember = useServerFn(addMemberFn);
  const callRemoveMember = useServerFn(removeMemberFn);
  const callSaveExpense = useServerFn(saveExpenseFn);
  const callDeleteExpense = useServerFn(deleteExpenseFn);
  const callAddSettlement = useServerFn(addSettlementFn);
  const callUpdateSettlement = useServerFn(updateSettlementFn);
  const callDeleteSettlement = useServerFn(deleteSettlementFn);
  const callClearSettlements = useServerFn(clearSettlementsFn);

  const callRegenerateInvite = useServerFn(regenerateInviteFn);
  const callDeleteTrip = useServerFn(deleteTripFn);
  const callUploadReceipt = useServerFn(uploadReceiptFn);
  const callSetPersonalBudget = useServerFn(setPersonalBudgetFn);
  const callSaveWithdrawal = useServerFn(saveCashWithdrawalFn);
  const callDeleteWithdrawal = useServerFn(deleteCashWithdrawalFn);

  const mutate = useMutation({
    mutationFn: async (task: () => Promise<unknown>) => task(),
    onSuccess: invalidate,
  });
  const run = useCallback(
    async (task: () => Promise<unknown>) => {
      await mutate.mutateAsync(task);
    },
    [mutate],
  );

  const pushExpense = useCallback(
    async (input: ExpenseInput) => {
      let receiptPath = input.receiptPath ?? null;
      if (input.receiptData) {
        const uploaded = await callUploadReceipt({
          data: { tripId: input.tripId, dataUrl: input.receiptData },
        });
        receiptPath = uploaded.path;
      }
      await callSaveExpense({
        data: {
          id: input.id,
          tripId: input.tripId,
          description: input.description,
          category: input.category,
          date: input.date,
          originalCost: input.originalCost,
          originalCurrency: input.originalCurrency,
          splits: input.splits,
          isPersonal: input.isPersonal ?? false,
          paymentMethod: input.paymentMethod ?? "card",
          locationName: input.locationName ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          receiptPath,
        },
      });
    },
    [callSaveExpense, callUploadReceipt],
  );

  const saveExpense = useCallback(
    async (input: ExpenseInput) => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const entry: QueuedExpense = {
          clientId:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          queuedAt: Date.now(),
          id: input.id,
          tripId: input.tripId,
          description: input.description,
          category: input.category,
          date: input.date,
          originalCost: input.originalCost,
          originalCurrency: input.originalCurrency,
          splits: input.splits,
          isPersonal: input.isPersonal ?? false,
          paymentMethod: input.paymentMethod ?? "card",
          locationName: input.locationName ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          receiptPath: input.receiptPath ?? null,
          receiptData: input.receiptData ?? null,
        };
        setQueue(enqueueExpense(entry));
        return;
      }
      await run(() => pushExpense(input));
    },
    [pushExpense, run],
  );

  // Drain the offline queue whenever the connection is available.
  const syncing = useRef(false);
  const drainQueue = useCallback(async () => {
    if (syncing.current) return;
    const pending = readQueue();
    if (pending.length === 0) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    syncing.current = true;
    let synced = 0;
    let failed = 0;
    try {
      for (const entry of pending) {
        try {
          await pushExpense({
            id: entry.id,
            tripId: entry.tripId,
            description: entry.description,
            category: entry.category,
            date: entry.date,
            originalCost: entry.originalCost,
            originalCurrency: entry.originalCurrency,
            splits: entry.splits,
            isPersonal: entry.isPersonal,
            paymentMethod: entry.paymentMethod,
            locationName: entry.locationName,
            latitude: entry.latitude,
            longitude: entry.longitude,
            receiptPath: entry.receiptPath,
            receiptData: entry.receiptData,
          });
          setQueue(removeFromQueue(entry.clientId));
          synced += 1;
        } catch {
          failed += 1;
        }
      }
    } finally {
      syncing.current = false;
    }
    if (synced > 0) {
      await invalidate();
      toast.success("All offline expenses have been synced.");
    }
    if (failed > 0) {
      toast.error(
        `${failed} offline ${failed === 1 ? "expense" : "expenses"} couldn't sync yet — we'll retry automatically.`,
      );
    }
  }, [invalidate, pushExpense]);

  useEffect(() => {
    if (!online) return;
    void drainQueue();
  }, [online, drainQueue]);

  const value: VoyagerContextValue = {
    loading: query.isPending,
    trips: snapshot.trips,
    trip,
    expenses,
    settlements,
    withdrawals,
    setPersonalBudget: async (budget) => {
      if (!trip) return;
      await run(() => callSetPersonalBudget({ data: { tripId: trip.id, budget } }));
    },
    addWithdrawal: async (input) => {
      if (!trip) return;
      await run(() => callSaveWithdrawal({ data: { tripId: trip.id, ...input } }));
    },
    deleteWithdrawal: async (withdrawalId) => {
      await run(() => callDeleteWithdrawal({ data: { withdrawalId } }));
    },
    currentUser,
    isAdmin: Boolean(trip && currentUser && currentUser.id === trip.adminId),
    online,
    pendingSyncCount: queue.length,
    rates: ratesState.rates,
    ratesLastFetched: ratesState.ratesLastFetched,
    ratesStatus: ratesState.status,
    refreshRates: ratesState.refresh,
    setActiveTrip,
    refresh: invalidate,
    createTrip: async (input) => {
      const result = await callCreateTrip({ data: input });
      await invalidate();
      setActiveTrip(result.tripId);
    },
    updateTrip: (tripId, patch) => run(() => callUpdateTrip({ data: { tripId, ...patch } })),
    deleteTrip: async (tripId) => {
      await callDeleteTrip({ data: { tripId } });
      const next = snapshot.trips.find((t) => t.id !== tripId);
      if (next) setActiveTrip(next.id);
      else {
        setActiveTripId(null);
        try {
          window.localStorage.removeItem(ACTIVE_TRIP_KEY);
        } catch {
          /* ignore */
        }
      }
      writeQueue(readQueue().filter((q) => q.tripId !== tripId));
      setQueue(readQueue());
      await invalidate();
    },
    addMember: (tripId, name) => run(() => callAddMember({ data: { tripId, name } })),
    removeMember: (_tripId, memberId) => run(() => callRemoveMember({ data: { memberId } })),
    saveExpense,
    deleteExpense: async (expenseId) => {
      if (expenseId.startsWith("pending:")) {
        setQueue(removeFromQueue(expenseId.slice("pending:".length)));
        return;
      }
      await run(() => callDeleteExpense({ data: { expenseId } }));
    },
    settleDebt: ({ fromId, toId, amount, settledAt, note }) =>
      run(() =>
        callAddSettlement({
          data: {
            tripId: trip!.id,
            fromId,
            toId,
            amount,
            currency: trip!.baseCurrency,
            settledAt: settledAt ?? null,
            note: note ?? null,
          },
        }),
      ),
    updateSettlement: (input) => run(() => callUpdateSettlement({ data: input })),
    deleteSettlement: (settlementId) => run(() => callDeleteSettlement({ data: { settlementId } })),
    unsettleAll: () => run(() => callClearSettlements({ data: { tripId: trip!.id } })),

    regenerateInvite: async (tripId) => {
      const result = await callRegenerateInvite({ data: { tripId } });
      await invalidate();
      return result.code;
    },
  };

  return <VoyagerContext.Provider value={value}>{children}</VoyagerContext.Provider>;
}

export function useVoyager(): VoyagerContextValue {
  const ctx = useContext(VoyagerContext);
  if (!ctx) throw new Error("useVoyager must be used inside VoyagerProvider");
  return ctx;
}

export function useVoyagerTrip() {
  const ctx = useVoyager();
  if (!ctx.trip || !ctx.currentUser) {
    throw new Error("No active voyage — render this inside a voyage-scoped screen");
  }
  return { ...ctx, trip: ctx.trip, currentUser: ctx.currentUser };
}
