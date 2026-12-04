import { convertAmount, roundMoney, type RateTable } from "./currencies";
import type { CashWithdrawal, Category, CurrencyCode, Expense, Settlement, Trip } from "./types";

const SOLO_TOLERANCE = 0.01;

/**
 * True when this member is the only payer AND the only consumer of the whole
 * expense — in practice a personal expense, even without the explicit flag.
 */
export function isSoloExpense(expense: Expense, memberId: string): boolean {
  const active = expense.splits.filter((s) => (s.paidAmount || 0) > 0 || (s.owedAmount || 0) > 0);
  const split = active[0];
  if (active.length !== 1 || !split || split.memberId !== memberId) return false;
  const cost = expense.originalCost;
  if (!(cost > 0)) return false;
  return (
    Math.abs((split.paidAmount || 0) - cost) <= SOLO_TOLERANCE &&
    Math.abs((split.owedAmount || 0) - cost) <= SOLO_TOLERANCE
  );
}

/** Marked personal, or recognised as a solo expense of the given member. */
export function effectivePersonal(expense: Expense, memberId?: string | null): boolean {
  if (expense.isPersonal) return true;
  return Boolean(memberId) && isSoloExpense(expense, memberId!);
}

/** Expenses that take part in group debts (personal solo spend never does). */
export function groupExpenses(expenses: Expense[], memberId?: string | null): Expense[] {
  return expenses.filter((e) => !effectivePersonal(e, memberId));
}

export function personalExpenses(expenses: Expense[], memberId: string): Expense[] {
  return expenses.filter(
    (e) => effectivePersonal(e, memberId) && e.splits.some((s) => s.memberId === memberId),
  );
}

/**
 * What one traveller actually consumed: their share of group expenses plus
 * their own personal expenses, in the trip base currency.
 */
export function personalConsumedTotal(
  expenses: Expense[],
  memberId: string,
  base: CurrencyCode,
  rates: RateTable,
): number {
  let total = 0;
  for (const expense of expenses) {
    const split = expense.splits.find((s) => s.memberId === memberId);
    if (!split) continue;
    total += convertAmount(split.owedAmount || 0, expense.originalCurrency, base, rates);
  }
  return total;
}

export interface CashPocket {
  memberId: string;
  currency: CurrencyCode;
  withdrawn: number;
  spent: number;
  remaining: number;
}

/** Physical cash held per member per currency: withdrawn minus cash-paid. */
export function cashInPocket(withdrawals: CashWithdrawal[], expenses: Expense[]): CashPocket[] {
  const map = new Map<string, CashPocket>();
  const entry = (memberId: string, currency: CurrencyCode) => {
    const key = `${memberId}|${currency}`;
    let found = map.get(key);
    if (!found) {
      found = { memberId, currency, withdrawn: 0, spent: 0, remaining: 0 };
      map.set(key, found);
    }
    return found;
  };

  for (const w of withdrawals) {
    entry(w.memberId, w.currency).withdrawn += w.amount;
  }
  for (const expense of expenses) {
    if (expense.paymentMethod !== "cash") continue;
    for (const split of expense.splits) {
      if (!split.paidAmount) continue;
      entry(split.memberId, expense.originalCurrency).spent += split.paidAmount;
    }
  }
  for (const pocket of map.values()) {
    pocket.remaining = pocket.withdrawn - pocket.spent;
  }
  return [...map.values()];
}

export function expenseTotalPaid(expense: Expense): number {
  return expense.splits.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
}

export function expenseTotalOwed(expense: Expense): number {
  return expense.splits.reduce((sum, s) => sum + (s.owedAmount || 0), 0);
}

export function expenseInBase(expense: Expense, base: CurrencyCode, rates: RateTable): number {
  return convertAmount(expense.originalCost, expense.originalCurrency, base, rates);
}

export interface MemberCashFlow {
  /** Everything this member paid out of pocket, personal expenses included. */
  paid: number;
  /** Amount fronted for other travellers, less settlements received. */
  lent: number;
  /** Amount others fronted for this member, less settlements paid. */
  borrowed: number;
}

/** Paid / lent / borrowed breakdown; lent − borrowed equals the group net balance. */
export function memberCashFlow(
  trip: Trip,
  expenses: Expense[],
  rates: RateTable,
  settlements: Settlement[],
  memberId: string,
): MemberCashFlow {
  const base = trip.baseCurrency;
  let paid = 0;
  let lent = 0;
  let borrowed = 0;
  for (const expense of expenses) {
    const split = expense.splits.find((s) => s.memberId === memberId);
    if (!split) continue;
    const myPaid = convertAmount(split.paidAmount || 0, expense.originalCurrency, base, rates);
    const myOwed = convertAmount(split.owedAmount || 0, expense.originalCurrency, base, rates);
    paid += myPaid;
    if (effectivePersonal(expense, memberId)) continue;
    if (myPaid > myOwed) lent += myPaid - myOwed;
    else borrowed += myOwed - myPaid;
  }
  for (const s of settlements) {
    const amount = convertAmount(s.amount, s.currency, base, rates);
    if (s.fromId === memberId) borrowed -= amount;
    if (s.toId === memberId) lent -= amount;
  }
  return { paid, lent, borrowed };
}

export interface MemberTotals {
  memberId: string;
  paid: number;
  owed: number;
  net: number;
}

export function memberTotals(
  trip: Trip,
  expenses: Expense[],
  rates: RateTable,
  settlements: Settlement[] = [],
  options: { includePersonal?: boolean; soloPersonalFor?: string | null } = {},
): MemberTotals[] {
  const base = trip.baseCurrency;
  const map = new Map<string, MemberTotals>(
    trip.members.map((m) => [m.id, { memberId: m.id, paid: 0, owed: 0, net: 0 }]),
  );

  for (const expense of expenses) {
    // Personal (solo) expenses never create or settle group debts.
    if (!options.includePersonal && effectivePersonal(expense, options.soloPersonalFor)) continue;
    for (const split of expense.splits) {
      const entry = map.get(split.memberId);
      if (!entry) continue;
      entry.paid += convertAmount(split.paidAmount || 0, expense.originalCurrency, base, rates);
      entry.owed += convertAmount(split.owedAmount || 0, expense.originalCurrency, base, rates);
    }
  }

  // A settlement counts as a real payment: the payer's "paid" grows, and the
  // recipient's "owed" grows by the same amount, so totals stay consistent.
  for (const settlement of settlements) {
    const from = map.get(settlement.fromId);
    const to = map.get(settlement.toId);
    const amount = convertAmount(settlement.amount, settlement.currency, base, rates);
    if (from) from.paid += amount;
    if (to) to.owed += amount;
  }

  for (const entry of map.values()) {
    entry.net = entry.paid - entry.owed;
  }

  return trip.members.map((m) => map.get(m.id)!);
}

export interface DebtTransfer {
  fromId: string;
  toId: string;
  amount: number;
}

/** Minimal-transaction debt simplification (greedy largest debtor / largest creditor). */
export function simplifyDebts(totals: MemberTotals[], currency: CurrencyCode): DebtTransfer[] {
  const debtors = totals
    .filter((t) => t.net < -0.005)
    .map((t) => ({ id: t.memberId, amount: -t.net }))
    .sort((a, b) => b.amount - a.amount);
  const creditors = totals
    .filter((t) => t.net > 0.005)
    .map((t) => ({ id: t.memberId, amount: t.net }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: DebtTransfer[] = [];
  let i = 0;
  let j = 0;
  let guard = 0;
  while (i < debtors.length && j < creditors.length && guard++ < 500) {
    const debtor = debtors[i]!;
    const creditor = creditors[j]!;
    const amount = Math.min(debtor.amount, creditor.amount);
    const rounded = roundMoney(amount, currency);
    if (rounded > 0) {
      transfers.push({ fromId: debtor.id, toId: creditor.id, amount: rounded });
    }
    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount < 0.005) i++;
    if (creditor.amount < 0.005) j++;
  }
  return transfers;
}

/**
 * Direct, person-to-person debts: each traveller only ever pays the people who
 * actually covered their share, so settling one debt never re-routes another.
 */
export function pairwiseDebts(
  trip: Trip,
  expenses: Expense[],
  rates: RateTable,
  settlements: Settlement[] = [],
  options: { soloPersonalFor?: string | null } = {},
): DebtTransfer[] {
  const base = trip.baseCurrency;
  const owe = new Map<string, number>();
  const add = (from: string, to: string, amount: number) => {
    if (from === to || !(amount > 0)) return;
    const key = `${from}|${to}`;
    owe.set(key, (owe.get(key) ?? 0) + amount);
  };

  for (const expense of expenses) {
    if (effectivePersonal(expense, options.soloPersonalFor)) continue;
    const totalPaid = expenseTotalPaid(expense);
    if (!(totalPaid > 0)) continue;
    const payers = expense.splits.filter((s) => (s.paidAmount || 0) > 0);
    for (const ower of expense.splits) {
      const owed = ower.owedAmount || 0;
      if (!(owed > 0)) continue;
      for (const payer of payers) {
        const portion = owed * ((payer.paidAmount || 0) / totalPaid);
        add(
          ower.memberId,
          payer.memberId,
          convertAmount(portion, expense.originalCurrency, base, rates),
        );
      }
    }
  }

  // A recorded payment cancels out debt in the opposite direction.
  for (const s of settlements) {
    add(s.toId, s.fromId, convertAmount(s.amount, s.currency, base, rates));
  }

  const seen = new Set<string>();
  const out: DebtTransfer[] = [];
  for (const key of owe.keys()) {
    const [a, b] = key.split("|") as [string, string];
    const pair = [a, b].sort().join("|");
    if (seen.has(pair)) continue;
    seen.add(pair);
    const net = (owe.get(`${a}|${b}`) ?? 0) - (owe.get(`${b}|${a}`) ?? 0);
    const rounded = roundMoney(Math.abs(net), base);
    if (rounded <= 0) continue;
    out.push(
      net > 0 ? { fromId: a, toId: b, amount: rounded } : { fromId: b, toId: a, amount: rounded },
    );
  }
  return out.sort((x, y) => y.amount - x.amount);
}

export interface PlannedTransfer extends DebtTransfer {
  /** How much of this transfer has already been recorded as paid. */
  paid: number;
  remaining: number;
  settled: boolean;
}

/**
 * Matches recorded payments against a fixed list of planned transfers, so
 * marking one transfer settled never reshuffles the remaining ones.
 */
export function settlementPlan(
  transfers: DebtTransfer[],
  settlements: Settlement[],
  base: CurrencyCode,
  rates: RateTable,
): PlannedTransfer[] {
  const pool = new Map<string, number>();
  for (const s of settlements) {
    const key = `${s.fromId}|${s.toId}`;
    pool.set(key, (pool.get(key) ?? 0) + convertAmount(s.amount, s.currency, base, rates));
  }
  return transfers.map((t) => {
    const key = `${t.fromId}|${t.toId}`;
    const available = pool.get(key) ?? 0;
    const paid = Math.min(available, t.amount);
    pool.set(key, available - paid);
    const remaining = roundMoney(Math.max(0, t.amount - paid), base);
    return { ...t, paid, remaining, settled: remaining <= 0.005 };
  });
}


export function categoryTotals(
  expenses: Expense[],
  base: CurrencyCode,
  rates: RateTable,
): { category: Category; total: number }[] {
  const map = new Map<Category, number>();
  for (const expense of expenses) {
    const value = expenseInBase(expense, base, rates);
    map.set(expense.category, (map.get(expense.category) ?? 0) + value);
  }
  return [...map.entries()]
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

/** Per-category totals for one member, from either their owed share or what they paid. */
export function categoryTotalsForMember(
  expenses: Expense[],
  memberId: string,
  mode: "owed" | "paid",
  base: CurrencyCode,
  rates: RateTable,
): { category: Category; total: number }[] {
  const map = new Map<Category, number>();
  for (const expense of expenses) {
    const split = expense.splits.find((s) => s.memberId === memberId);
    if (!split) continue;
    const raw = mode === "owed" ? split.owedAmount || 0 : split.paidAmount || 0;
    if (!raw) continue;
    const value = convertAmount(raw, expense.originalCurrency, base, rates);
    map.set(expense.category, (map.get(expense.category) ?? 0) + value);
  }
  return [...map.entries()]
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

export function dailyTotals(
  expenses: Expense[],
  base: CurrencyCode,
  rates: RateTable,
): { date: string; total: number; cumulative: number }[] {
  const map = new Map<string, number>();
  for (const expense of expenses) {
    const day = expense.date.slice(0, 10);
    map.set(day, (map.get(day) ?? 0) + expenseInBase(expense, base, rates));
  }
  let cumulative = 0;
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, total]) => {
      cumulative += total;
      return { date, total, cumulative };
    });
}

/** Split `amount` equally across `count` participants, distributing remainder units. */
export function splitEqually(amount: number, count: number, decimals: number): number[] {
  if (count <= 0) return [];
  const factor = Math.pow(10, decimals);
  const units = Math.round(amount * factor);
  const base = Math.floor(units / count);
  const remainder = units - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i < remainder ? 1 : 0)) / factor);
}

/** Split `amount` by weights (shares), largest-remainder so parts sum exactly. */
export function splitByShares(amount: number, weights: number[], decimals: number): number[] {
  const total = weights.reduce((s, w) => s + (w > 0 ? w : 0), 0);
  if (total <= 0) return weights.map(() => 0);
  const factor = Math.pow(10, decimals);
  const units = Math.round(amount * factor);
  const raw = weights.map((w) => (w > 0 ? (units * w) / total : 0));
  const floored = raw.map(Math.floor);
  let remainder = units - floored.reduce((s, v) => s + v, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .filter((o) => (weights[o.i] ?? 0) > 0)
    .sort((a, b) => b.frac - a.frac);
  for (const o of order) {
    if (remainder <= 0) break;
    floored[o.i] = (floored[o.i] ?? 0) + 1;
    remainder -= 1;
  }
  return floored.map((u) => u / factor);
}
