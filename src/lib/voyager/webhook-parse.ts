// Client-safe helpers for the expense automation webhook (MacroDroid / Google Pay).
import { CATEGORIES, CURRENCY_CODES, type Category, type CurrencyCode } from "./types";

export async function hashWebhookToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newWebhookToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return "vgr_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Unambiguous symbols only; "$" is resolved against the voyage currency.
const SYMBOLS: [string, CurrencyCode][] = [
  ["NT$", "TWD"],
  ["₪", "ILS"],
  ["€", "EUR"],
  ["¥", "JPY"],
  ["₨", "NPR"],
  ["₱", "PHP"],
  ["฿", "THB"],
  ["د.إ", "AED"],
];

export function detectCurrency(text: string, fallback: CurrencyCode): CurrencyCode {
  const upper = text.toUpperCase();
  // Match qualified dollars before generic "$"; a voyage's currency must not
  // override the explicit currency on a bank notification.
  const dollars: [RegExp, CurrencyCode][] = [
    [/(^|[^A-Z])(?:AU|A)\$/, "AUD"],
    [/(^|[^A-Z])NZ\$/, "NZD"],
    [/(^|[^A-Z])(?:CA|C)\$/, "CAD"],
    [/(^|[^A-Z])(?:SG|S)\$/, "SGD"],
    [/(^|[^A-Z])US\$/, "USD"],
  ];
  for (const [pattern, code] of dollars) if (pattern.test(upper)) return code;
  for (const code of CURRENCY_CODES) {
    if (new RegExp(`(^|[^A-Z])${code}([^A-Z]|$)`).test(upper)) return code;
  }
  if (/\bNIS\b/.test(upper)) return "ILS";
  for (const [sym, code] of SYMBOLS) if (text.includes(sym)) return code;
  if (text.includes("$")) {
    return ["USD", "CAD", "AUD", "NZD", "SGD"].includes(fallback) ? fallback : "USD";
  }
  return fallback;
}

/** Parses "1,234.56", "1.234,56", "42,50", "₪42.50" into a number. */
export function parseAmount(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : null;
  if (typeof raw !== "string") return null;
  const m = raw.match(/\d[\d.,\s]*\d|\d/);
  if (!m) return null;
  let s = m[0].replace(/\s/g, "");
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    const thou = dec === "." ? "," : ".";
    s = s.split(thou).join("").replace(dec, ".");
  } else if (lastComma >= 0) {
    const decimals = s.length - lastComma - 1;
    s = decimals === 3 && s.split(",").length >= 2 ? s.replace(/,/g, "") : s.replace(/,/g, ".");
    if (s.split(".").length > 2) s = s.replace(/\.(?=.*\.)/g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** Pulls a merchant name out of a payment notification like "₪42.50 at Super-Pharm". */
export function parseMerchant(text: string): string | null {
  // Bank notifications may put the merchant before the amount instead of "at".
  const colon = text.match(/^\s*([^:\n]+):\s*((?:[A-Z]{1,3}\$?|[₪€¥₨₱฿]|\$)\s*)?\d/i);
  const merchant = colon?.[1]?.trim();
  if (merchant && merchant.length > 1) return merchant.slice(0, 120);
  const at = text.match(/\b(?:at|to|@)\s+(.+?)(?:\s+(?:with|using|on)\s+|[.\n]|$)/i);
  const name = at?.[1]?.trim();
  return name && name.length > 1 ? name.slice(0, 120) : null;
}

const KEYWORDS: [RegExp, Category][] = [
  [/uber|lyft|taxi|gett|bolt|grab|metro|train|rail|bus|airline|air |fuel|gas station|parking|petrol/i, "Transport"],
  [/hotel|hostel|airbnb|booking\.com|inn\b|resort|lodge/i, "Lodging"],
  [/supermarket|grocery|market|shufersal|rami levy|7-eleven|7 eleven|family ?mart|lawson|aldi|lidl|tesco/i, "Groceries"],
  [/restaurant|cafe|café|coffee|starbucks|mcdonald|burger|pizza|bar\b|pub|bistro|kitchen|sushi|bakery|food/i, "Food & Dining"],
  [/museum|tour|ticket|park|cinema|theat|zoo|spa/i, "Activities"],
  [/insurance|fee|visa|atm|commission/i, "Fees & Insurance"],
  [/store|shop|mall|zara|h&m|uniqlo|pharm|amazon/i, "Shopping"],
];

export function guessCategory(text: string, explicit?: unknown): Category {
  if (typeof explicit === "string") {
    const hit = CATEGORIES.find((c) => c.toLowerCase() === explicit.trim().toLowerCase());
    if (hit) return hit;
  }
  for (const [re, cat] of KEYWORDS) if (re.test(text)) return cat;
  return "Other";
}
