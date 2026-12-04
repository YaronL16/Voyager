import { CURRENCIES, convertAmount, type RateTable } from "./currencies";
import {
  CATEGORIES,
  CURRENCY_CODES,
  type Category,
  type CurrencyCode,
  type Expense,
  type Member,
  type Split,
  type Trip,
} from "./types";

/* ------------------------------------------------------------------ */
/* CSV primitives                                                      */
/* ------------------------------------------------------------------ */

export function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** Quote-aware split of a whole CSV document into rows of fields. */
export function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i]!;
    if (inQuotes) {
      if (char === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  row.push(field);
  rows.push(row);

  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

/* ------------------------------------------------------------------ */
/* Category / currency mapping                                         */
/* ------------------------------------------------------------------ */

const SPLITWISE_TO_CATEGORY: Record<string, Category> = {
  "food and drink": "Food & Dining",
  dining: "Food & Dining",
  "dining out": "Food & Dining",
  restaurant: "Food & Dining",
  liquor: "Food & Dining",
  groceries: "Groceries",
  transportation: "Transport",
  travel: "Transport",
  flight: "Transport",
  flights: "Transport",
  train: "Transport",
  "car rental": "Transport",
  accommodation: "Lodging",
  lodging: "Lodging",
  airbnb: "Lodging",
  hostel: "Lodging",
  food: "Food & Dining",
  drinks: "Food & Dining",
  supermarket: "Groceries",
  activities: "Activities",
  tours: "Activities",
  attractions: "Activities",
  shopping: "Shopping",
  insurance: "Fees & Insurance",
  "travel insurance": "Fees & Insurance",
  fees: "Fees & Insurance",
  "bank fee": "Fees & Insurance",
  "atm fee": "Fees & Insurance",
  "fees & insurance": "Fees & Insurance",
  misc: "Other",
  car: "Transport",
  "bus/train": "Transport",
  "bus or train": "Transport",
  taxi: "Transport",
  plane: "Transport",
  gas: "Transport",
  "gas/fuel": "Transport",
  parking: "Transport",
  hotel: "Lodging",
  rent: "Lodging",
  housing: "Lodging",
  mortgage: "Lodging",
  entertainment: "Activities",
  games: "Activities",
  movies: "Activities",
  music: "Activities",
  sports: "Activities",
  clothing: "Shopping",
  electronics: "Shopping",
  gifts: "Shopping",
  general: "Other",
  other: "Other",
};

const CATEGORY_TO_SPLITWISE: Record<Category, string> = {
  "Food & Dining": "Food and drink",
  Transport: "Transportation",
  Lodging: "Hotel",
  Activities: "Entertainment",
  Shopping: "Clothing",
  Groceries: "Groceries",
  "Fees & Insurance": "General",
  Other: "General",
};

export function toSplitwiseCategory(category: Category): string {
  return CATEGORY_TO_SPLITWISE[category] ?? "General";
}

export function fromSplitwiseCategory(raw: string): Category {
  const key = raw.trim().toLowerCase();
  if (!key) return "Other";
  const mapped = SPLITWISE_TO_CATEGORY[key];
  if (mapped) return mapped;
  const exact = CATEGORIES.find((c) => c.toLowerCase() === key);
  return exact ?? "Other";
}

export function toCurrencyCode(raw: string): CurrencyCode | null {
  const code = raw.trim().toUpperCase();
  return (CURRENCY_CODES as readonly string[]).includes(code) ? (code as CurrencyCode) : null;
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

export const CSV_BOM = "\uFEFF";

function money(value: number): string {
  const safe = Math.abs(value) < 0.005 ? 0 : value;
  return safe.toFixed(2);
}

function isoDate(value: string): string {
  return value.slice(0, 10);
}

export function buildSplitwiseCsv(
  trip: Pick<Trip, "members" | "baseCurrency">,
  expenses: Expense[],
  rates: RateTable,
  today = new Date(),
): string {
  const members: Member[] = trip.members;
  const header = ["Date", "Description", "Category", "Cost", "Currency", ...members.map((m) => m.name)];
  const lines = [header.map(escapeCsvField).join(",")];

  const totals = new Map<string, number>(members.map((m) => [m.id, 0]));

  const sorted = [...expenses].sort((a, b) => isoDate(a.date).localeCompare(isoDate(b.date)));
  for (const expense of sorted) {
    const nets = members.map((m) => {
      const split = expense.splits.find((s) => s.memberId === m.id);
      const net = (split?.paidAmount ?? 0) - (split?.owedAmount ?? 0);
      totals.set(
        m.id,
        (totals.get(m.id) ?? 0) +
          convertAmount(net, expense.originalCurrency, trip.baseCurrency, rates),
      );
      return money(net);
    });
    lines.push(
      [
        isoDate(expense.date),
        expense.description,
        toSplitwiseCategory(expense.category),
        money(expense.originalCost),
        expense.originalCurrency,
        ...nets,
      ]
        .map(escapeCsvField)
        .join(","),
    );
  }

  lines.push(
    [
      today.toISOString().slice(0, 10),
      "Total balance",
      " ",
      " ",
      trip.baseCurrency,
      ...members.map((m) => money(totals.get(m.id) ?? 0)),
    ]
      .map(escapeCsvField)
      .join(","),
  );

  return CSV_BOM + lines.join("\n") + "\n";
}

/* ------------------------------------------------------------------ */
/* Import parsing                                                      */
/* ------------------------------------------------------------------ */

export interface ParsedSplitwiseRow {
  date: string;
  description: string;
  category: string;
  cost: number;
  currency: string;
  /** Net balance per CSV member column, aligned with `memberNames`. */
  nets: number[];
}

export interface ParsedSplitwiseFile {
  memberNames: string[];
  rows: ParsedSplitwiseRow[];
  skipped: number;
  /** False when the file has no per-traveller columns (payer must be chosen). */
  hasMemberColumns: boolean;
}

function parseNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
  if (!cleaned || cleaned === "-") return 0;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : 0;
}

/** Accepts ISO, d/m/y and m/d/y with - . or / separators. */
export function toIsoDate(raw: string): string {
  const value = raw.trim();
  const iso = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2]!.padStart(2, "0")}-${iso[3]!.padStart(2, "0")}`;
  }
  const dmy = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (dmy) {
    let a = Number(dmy[1]);
    let b = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    // Ambiguous d/m vs m/d — default to day-first unless impossible.
    if (a > 12 && b <= 12) {
      // already day-first
    } else if (b > 12 && a <= 12) {
      const swap = a;
      a = b;
      b = swap;
    }
    return `${year}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`;
  }
  const parsedDate = new Date(value);
  if (!Number.isNaN(parsedDate.getTime())) return parsedDate.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

const FIELD_PATTERNS = {
  date: [/^date$/, /date/],
  description: [/^description$/, /item ?description/, /^item$/, /description/, /^detail/, /^what/, /^title$/, /^name$/, /^vendor$/, /^merchant$/, /^payee$/],
  category: [/^category$/, /category/, /^type$/],
  cost: [/^cost$/, /^amount$/, /^total$/, /^price$/, /^sum$/, /amount/, /cost/, /price/],
  currency: [/^currency$/, /currency/, /^ccy$/],
} as const;

function findColumn(header: string[], patterns: readonly RegExp[], used: Set<number>): number {
  for (const pattern of patterns) {
    for (let i = 0; i < header.length; i += 1) {
      if (used.has(i)) continue;
      const label = header[i]!.trim().toLowerCase();
      if (label && pattern.test(label)) {
        used.add(i);
        return i;
      }
    }
  }
  return -1;
}

/** Headers that are never a traveller, even when they hold numbers. */
const NON_MEMBER_HEADER =
  /^(date|description|item|item description|category|type|cost|amount|currency|ccy|notes?|note|vendor|merchant|payee|location|place|city|country|receipt|total|total .*|.* total|balance|sum|paid by|payer|unnamed.*)$/;

export function parseSplitwiseCsv(text: string): ParsedSplitwiseFile {
  const rows = parseCsvRows(text);
  if (rows.length === 0) {
    return { memberNames: [], rows: [], skipped: 0, hasMemberColumns: false };
  }

  const header = rows[0]!.map((h) => h.trim());
  const used = new Set<number>();
  const dateIndex = findColumn(header, FIELD_PATTERNS.date, used);
  const descriptionIndex = findColumn(header, FIELD_PATTERNS.description, used);
  const categoryIndex = findColumn(header, FIELD_PATTERNS.category, used);
  const costIndex = findColumn(header, FIELD_PATTERNS.cost, used);
  const currencyIndex = findColumn(header, FIELD_PATTERNS.currency, used);

  if (dateIndex === -1 || costIndex === -1) {
    throw new Error(
      "Couldn't find a date column and an amount column in that file — check the header row.",
    );
  }

  const dataRows = rows.slice(1);
  const memberColumns: { name: string; index: number }[] = [];
  const memberStart = Math.max(currencyIndex, costIndex, descriptionIndex, dateIndex) + 1;
  for (let i = memberStart; i < header.length; i += 1) {
    if (used.has(i)) continue;
    const label = header[i]!.trim();
    if (!label || NON_MEMBER_HEADER.test(label.toLowerCase())) continue;
    const hasNumbers = dataRows.some((r) => {
      const cell = (r[i] ?? "").trim();
      return cell !== "" && parseNumber(cell) !== 0;
    });
    if (hasNumbers) memberColumns.push({ name: label, index: i });
  }

  const memberNames = memberColumns.map((c) => c.name);
  const parsed: ParsedSplitwiseRow[] = [];
  let skipped = 0;

  for (const row of dataRows) {
    const description = (row[descriptionIndex] ?? "").trim();
    const cost = parseNumber((row[costIndex] ?? "").trim());
    const isSummary = description.toLowerCase().includes("total balance");
    if (isSummary || !Number.isFinite(cost) || cost === 0) {
      skipped += 1;
      continue;
    }
    parsed.push({
      date: toIsoDate((row[dateIndex] ?? "").trim()),
      description: description || "Imported expense",
      category: categoryIndex === -1 ? "" : (row[categoryIndex] ?? "").trim(),
      cost,
      currency: currencyIndex === -1 ? "" : (row[currencyIndex] ?? "").trim(),
      nets: memberColumns.map((c) => parseNumber(row[c.index])),
    });
  }

  return {
    memberNames,
    rows: parsed,
    skipped,
    hasMemberColumns: memberColumns.length > 0,
  };
}

/* ------------------------------------------------------------------ */
/* Split reconstruction                                                */
/* ------------------------------------------------------------------ */

/** Rebuild paid/owed splits from Splitwise net balances. */
export function splitsFromNets(
  cost: number,
  entries: { memberId: string; net: number }[],
): Split[] {
  const positives = entries.filter((e) => e.net > 0.004);
  const negatives = entries.filter((e) => e.net < -0.004);
  const owedTotal = negatives.reduce((sum, e) => sum + Math.abs(e.net), 0);

  const splits: Split[] = [];
  for (const entry of entries) {
    if (entry.net < -0.004) {
      splits.push({ memberId: entry.memberId, paidAmount: 0, owedAmount: Math.abs(entry.net) });
    } else if (entry.net > 0.004) {
      if (positives.length === 1) {
        splits.push({
          memberId: entry.memberId,
          paidAmount: cost,
          owedAmount: Math.max(cost - entry.net, 0),
        });
      } else {
        const share = Math.max(cost - owedTotal, 0) / positives.length;
        splits.push({
          memberId: entry.memberId,
          paidAmount: entry.net + share,
          owedAmount: share,
        });
      }
    } else {
      splits.push({ memberId: entry.memberId, paidAmount: 0, owedAmount: 0 });
    }
  }
  return splits.map((s) => ({
    memberId: s.memberId,
    paidAmount: Math.round(s.paidAmount * 100) / 100,
    owedAmount: Math.round(s.owedAmount * 100) / 100,
  }));
}

/* ------------------------------------------------------------------ */
/* De-duplication                                                      */
/* ------------------------------------------------------------------ */

export function isDuplicate(
  row: { date: string; description: string; cost: number; currency: CurrencyCode },
  existing: Expense[],
): boolean {
  const key = row.description.trim().toLowerCase();
  return existing.some(
    (e) =>
      isoDate(e.date) === row.date &&
      e.description.trim().toLowerCase() === key &&
      e.originalCurrency === row.currency &&
      Math.abs(e.originalCost - row.cost) <= 0.01,
  );
}

/* ------------------------------------------------------------------ */
/* Import plan                                                         */
/* ------------------------------------------------------------------ */

export interface ImportDraft {
  description: string;
  category: Category;
  date: string;
  originalCost: number;
  originalCurrency: CurrencyCode;
  currencyFellBack: boolean;
  splits: Split[];
}

export interface ImportPlan {
  drafts: ImportDraft[];
  duplicates: number;
  currencyFallbacks: number;
}

/** Even split across participants, with the payer covering the whole cost. */
export function evenSplits(
  cost: number,
  payerId: string,
  participantIds: string[],
  decimals = 2,
): Split[] {
  const ids = participantIds.length > 0 ? participantIds : [payerId];
  const factor = Math.pow(10, decimals);
  const cents = Math.round(cost * factor);
  const base = Math.floor(cents / ids.length);
  let remainder = cents - base * ids.length;
  return ids.map((id) => {
    let share = base;
    if (remainder > 0) {
      share += 1;
      remainder -= 1;
    }
    return {
      memberId: id,
      paidAmount: id === payerId ? cents / factor : 0,
      owedAmount: share / factor,
    };
  });
}

export function buildImportPlan(options: {
  rows: ParsedSplitwiseRow[];
  memberNames: string[];
  /** CSV column name -> trip member id, or null to ignore the column. */
  mapping: Record<string, string | null>;
  existing: Expense[];
  baseCurrency: CurrencyCode;
  /** Used when the file has no traveller columns. */
  fallback?: { payerId: string; participantIds: string[] } | null;
}): ImportPlan {
  const { rows, memberNames, mapping, existing, baseCurrency, fallback } = options;
  const drafts: ImportDraft[] = [];
  let duplicates = 0;
  let currencyFallbacks = 0;

  for (const row of rows) {
    const detected = toCurrencyCode(row.currency);
    const currency = detected ?? baseCurrency;
    const fellBack = detected === null;
    if (fellBack) currencyFallbacks += 1;

    const decimals = CURRENCIES[currency].decimals;
    const factor = Math.pow(10, decimals);
    const cost = Math.round(row.cost * factor) / factor;

    if (isDuplicate({ ...row, cost, currency }, existing)) {
      duplicates += 1;
      continue;
    }

    const entries = memberNames
      .map((name, i) => ({ memberId: mapping[name] ?? null, net: row.nets[i] ?? 0 }))
      .filter((e): e is { memberId: string; net: number } => e.memberId !== null);

    const splits =
      entries.length > 0
        ? splitsFromNets(cost, entries)
        : fallback
          ? evenSplits(cost, fallback.payerId, fallback.participantIds, decimals)
          : [];

    drafts.push({
      description: row.description,
      category: fromSplitwiseCategory(row.category),
      date: row.date,
      originalCost: cost,
      originalCurrency: currency,
      currencyFellBack: fellBack,
      splits,
    });
  }

  return { drafts, duplicates, currencyFallbacks };
}

export function matchMemberByName(name: string, members: Member[]): Member | undefined {
  const key = name.trim().toLowerCase();
  return members.find((m) => m.name.trim().toLowerCase() === key);
}
