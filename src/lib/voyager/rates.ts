import { useCallback, useEffect, useState } from "react";
import { CURRENCY_CODES } from "./types";
import { FALLBACK_RATES, type RateTable } from "./currencies";

const RATES_KEY = "voyager_exchange_rates";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ENDPOINT = "https://open.er-api.com/v6/latest/USD";

export interface RatesCache {
  rates: RateTable;
  ratesLastFetched: number | null;
}

export interface RatesState extends RatesCache {
  status: "fallback" | "cached" | "live" | "loading" | "error";
}

function readCache(): RatesCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(RATES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RatesCache;
    if (!parsed?.rates || typeof parsed.rates !== "object") return null;
    return { rates: parsed.rates, ratesLastFetched: parsed.ratesLastFetched ?? null };
  } catch {
    return null;
  }
}

function writeCache(cache: RatesCache) {
  try {
    window.localStorage.setItem(RATES_KEY, JSON.stringify(cache));
  } catch {
    /* storage unavailable — keep running on in-memory rates */
  }
}

async function fetchRates(): Promise<RateTable> {
  const res = await fetch(ENDPOINT);
  if (!res.ok) throw new Error(`Rate service responded ${res.status}`);
  const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
  if (!data.rates) throw new Error("Rate service returned no rates");
  const next: RateTable = { USD: 1 };
  for (const code of CURRENCY_CODES) {
    const value = data.rates[code];
    if (typeof value === "number" && value > 0) next[code] = value;
    else next[code] = FALLBACK_RATES[code] ?? 1;
  }
  return next;
}

export function useExchangeRates() {
  const [state, setState] = useState<RatesState>({
    rates: FALLBACK_RATES,
    ratesLastFetched: null,
    status: "fallback",
  });

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, status: "loading" }));
    try {
      const rates = await fetchRates();
      const ratesLastFetched = Date.now();
      writeCache({ rates, ratesLastFetched });
      setState({ rates, ratesLastFetched, status: "live" });
      return true;
    } catch {
      setState((prev) => ({
        ...prev,
        status: prev.ratesLastFetched ? "cached" : "error",
      }));
      return false;
    }
  }, []);

  useEffect(() => {
    const cache = readCache();
    if (cache) {
      setState({ ...cache, status: "cached" });
    }
    const age = cache?.ratesLastFetched ? Date.now() - cache.ratesLastFetched : Infinity;
    if (age > WEEK_MS) {
      void refresh();
    }
  }, [refresh]);

  return { ...state, refresh };
}

export function describeRateAge(ratesLastFetched: number | null): string {
  if (!ratesLastFetched) return "Rates: offline defaults";
  const diff = Date.now() - ratesLastFetched;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Rates: updated just now";
  if (minutes < 60) return `Rates: updated ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Rates: updated ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Rates: updated ${days} day${days === 1 ? "" : "s"} ago`;
}
