import { CURRENCY_CODES, type CurrencyCode } from "./types";

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: "USD", symbol: "$", label: "US Dollar", decimals: 2 },
  EUR: { code: "EUR", symbol: "€", label: "Euro", decimals: 2 },
  ILS: { code: "ILS", symbol: "₪", label: "Israeli Shekel", decimals: 2 },
  CAD: { code: "CAD", symbol: "$", label: "Canadian Dollar", decimals: 2 },
  AUD: { code: "AUD", symbol: "$", label: "Australian Dollar", decimals: 2 },
  NPR: { code: "NPR", symbol: "₨", label: "Nepalese Rupee", decimals: 2 },
  JPY: { code: "JPY", symbol: "¥", label: "Japanese Yen", decimals: 0 },
  TWD: { code: "TWD", symbol: "NT$", label: "Taiwan Dollar", decimals: 0 },
  NZD: { code: "NZD", symbol: "$", label: "New Zealand Dollar", decimals: 2 },
  AED: { code: "AED", symbol: "د.إ", label: "UAE Dirham", decimals: 2 },
  SGD: { code: "SGD", symbol: "$", label: "Singapore Dollar", decimals: 2 },
  PHP: { code: "PHP", symbol: "₱", label: "Philippine Peso", decimals: 2 },
  THB: { code: "THB", symbol: "฿", label: "Thai Baht", decimals: 2 },
};

export const CURRENCY_LIST = CURRENCY_CODES.map((c) => CURRENCIES[c]);

/** Rates are always expressed as units of X per 1 USD. */
export type RateTable = Record<string, number>;

export const FALLBACK_RATES: RateTable = {
  USD: 1,
  EUR: 0.92,
  ILS: 3.72,
  CAD: 1.36,
  AUD: 1.52,
  NPR: 133.4,
  JPY: 151.2,
  TWD: 31.8,
  NZD: 1.64,
  AED: 3.67,
  SGD: 1.34,
  PHP: 56.4,
  THB: 36.2,
};

export function convertAmount(
  amount: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  rates: RateTable,
): number {
  if (!Number.isFinite(amount)) return 0;
  if (fromCurrency === toCurrency) return amount;
  const from = rates[fromCurrency] ?? FALLBACK_RATES[fromCurrency] ?? 1;
  const to = rates[toCurrency] ?? FALLBACK_RATES[toCurrency] ?? 1;
  if (!from) return amount;
  return (amount / from) * to;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency];
  const value = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(Math.abs(amount) < 0.005 ? 0 : amount);
  return `${meta.symbol}${value}`;
}

export function formatMoneyWithCode(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency];
  // Don't repeat the code when the symbol already spells it out (e.g. ILS).
  if (meta.symbol.trim() === currency) return formatMoney(amount, currency);
  return `${formatMoney(amount, currency)} ${currency}`;
}

export function roundMoney(amount: number, currency: CurrencyCode): number {
  const factor = Math.pow(10, CURRENCIES[currency].decimals);
  return Math.round(amount * factor) / factor;
}
