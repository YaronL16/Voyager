import { useEffect, useState } from "react";
import type { Category, CurrencyCode, PaymentMethod, Split } from "./types";

export const SYNC_QUEUE_KEY = "voyager_sync_queue";

export interface QueuedExpense {
  clientId: string;
  queuedAt: number;
  /** Existing expense id when this queued entry is an edit, otherwise null. */
  id: string | null;
  tripId: string;
  description: string;
  category: Category;
  date: string;
  originalCost: number;
  originalCurrency: CurrencyCode;
  splits: Split[];
  isPersonal: boolean;
  paymentMethod: PaymentMethod;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Already-uploaded storage path, if any. */
  receiptPath: string | null;
  /** Base64 data URL waiting to be uploaded when the connection returns. */
  receiptData: string | null;
}

export function readQueue(): QueuedExpense[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as QueuedExpense[]) : [];
  } catch {
    return [];
  }
}

export function writeQueue(queue: QueuedExpense[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    /* storage full or blocked — nothing else we can do */
  }
}

export function enqueueExpense(entry: QueuedExpense): QueuedExpense[] {
  const queue = readQueue().filter(
    (q) => !(entry.id !== null && q.id === entry.id) && q.clientId !== entry.clientId,
  );
  const next = [...queue, entry];
  writeQueue(next);
  return next;
}

export function removeFromQueue(clientId: string): QueuedExpense[] {
  const next = readQueue().filter((q) => q.clientId !== clientId);
  writeQueue(next);
  return next;
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return online;
}
