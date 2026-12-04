export const CURRENCY_CODES = [
  "USD",
  "EUR",
  "ILS",
  "CAD",
  "AUD",
  "NPR",
  "JPY",
  "TWD",
  "NZD",
  "AED",
  "SGD",
  "PHP",
  "THB",
] as const;

export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export const CATEGORIES = [
  "Food & Dining",
  "Transport",
  "Lodging",
  "Activities",
  "Shopping",
  "Groceries",
  "Fees & Insurance",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type MemberRole = "admin" | "member";

export interface Member {
  id: string;
  name: string;
  avatar: string;
  role: MemberRole;
  /** Only ever populated for the signed-in user's own member row. */
  personalBudget?: number | null;
}

export type PaymentMethod = "card" | "cash";

export interface CashWithdrawal {
  id: string;
  tripId: string;
  memberId: string;
  /** Physical banknotes received. */
  amount: number;
  currency: CurrencyCode;
  /** What the card/bank account was charged. */
  chargedAmount: number;
  /** Currency of `chargedAmount`; falls back to the trip base currency. */
  chargedCurrency?: CurrencyCode | null;
  occurredAt: string;
  note?: string | null;
}

export interface Settlement {
  id: string;
  tripId: string;
  fromId: string;
  toId: string;
  amount: number;
  currency: CurrencyCode;
  settledAt: string;
  note?: string | null;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  baseCurrency: CurrencyCode;
  adminId: string;
  members: Member[];
  /** Optional trip-wide budget in the base currency. */
  globalBudget?: number | null;
  /** When false, debts stay direct between who paid and who was covered. */
  simplifyDebts?: boolean;
}

export interface Split {
  memberId: string;
  paidAmount: number;
  owedAmount: number;
}

export interface Expense {
  id: string;
  tripId: string;
  description: string;
  category: Category;
  date: string;
  originalCost: number;
  originalCurrency: CurrencyCode;
  splits: Split[];
  /** Solo spend: excluded from group debts, still counted in analytics. */
  isPersonal?: boolean;
  paymentMethod?: PaymentMethod;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  /** Storage path in the private `receipts` bucket. */
  receiptPath?: string | null;
  /** Short-lived signed URL, or a local base64 preview while offline. */
  receiptUrl?: string | null;
  /** True while this expense is only stored locally, awaiting sync. */
  pendingSync?: boolean;
  /** Local queue id for expenses that have not been synced yet. */
  clientId?: string;
}

export interface VoyagerState {
  version: number;
  trips: Trip[];
  expenses: Expense[];
  settlements: Settlement[];
  activeTripId: string;
  currentUserId: string;
}
