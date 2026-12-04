import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { CURRENCY_CODES, type CurrencyCode } from "@/lib/voyager/types";
import {
  detectCurrency,
  guessCategory,
  hashWebhookToken,
  parseAmount,
  parseMerchant,
} from "@/lib/voyager/webhook-parse";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

const Body = z.object({
  token: z.string().max(200).optional(),
  amount: z.union([z.number(), z.string().max(60)]).optional(),
  currency: z.string().max(10).optional(),
  description: z.string().max(200).optional(),
  merchant: z.string().max(200).optional(),
  text: z.string().max(2000).optional(),
  category: z.string().max(40).optional(),
  date: z.string().max(40).optional(),
  personal: z.union([z.boolean(), z.string().max(10)]).optional(),
  payment_method: z.enum(["card", "cash"]).optional(),
  timestamp: z.string().max(40).optional(),
  raw_text: z.string().max(2000).optional(),
  lat: z.union([z.number(), z.string().max(30)]).optional(),
  lon: z.union([z.number(), z.string().max(30)]).optional(),
  location: z.string().max(200).optional(),
});

function coord(v: unknown, limit: number): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.trim()) : NaN;
  return Number.isFinite(n) && Math.abs(n) <= limit && n !== 0 ? n : null;
}

async function placeName(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&lat=${lat}&lon=${lon}`,
      { headers: { Accept: "application/json", "User-Agent": "Voyager/1.0 (voyagerbudget.app)" }, signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return null;
    const b = (await res.json()) as { address?: Record<string, string | undefined> };
    const a = b.address ?? {};
    const place = a["city"] ?? a["town"] ?? a["village"] ?? a["suburb"] ?? a["municipality"] ?? a["county"];
    const country = a["country"];
    return [place, country].filter(Boolean).join(", ") || null;
  } catch {
    return null;
  }
}

function truthy(v: unknown, fallback: boolean): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    if (/^(true|1|yes|personal)$/i.test(v.trim())) return true;
    if (/^(false|0|no|group|shared)$/i.test(v.trim())) return false;
  }
  return fallback;
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : { text: String(parsed) };
  } catch {
    const params = new URLSearchParams(raw);
    if ([...params.keys()].some((k) => k in Body.shape)) return Object.fromEntries(params);
    return { text: raw };
  }
}

export const Route = createFileRoute("/api/public/expense")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const rawBody = await readBody(request);
        const parsed = Body.safeParse(rawBody);
        if (!parsed.success) return json({ error: "Invalid request body" }, 400);
        const body = parsed.data;

        const auth = request.headers.get("authorization") ?? "";
        const token =
          (auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "") ||
          url.searchParams.get("token") ||
          body.token ||
          "";
        if (!/^vgr_[a-f0-9]{48}$/.test(token)) return json({ error: "Missing or invalid key" }, 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const tokenHash = await hashWebhookToken(token);
        const { data: tok } = await supabaseAdmin
          .from("webhook_tokens")
          .select("id, user_id, trip_id")
          .eq("token_hash", tokenHash)
          .maybeSingle();
        if (!tok) return json({ error: "Missing or invalid key" }, 401);

        // Pick the voyage: the chosen one, else the one happening today, else the latest.
        const { data: memberships } = await supabaseAdmin
          .from("trip_members")
          .select("id, trip_id, trips!inner(id, name, start_date, end_date, base_currency)")
          .eq("user_id", tok.user_id);
        const rows = (memberships ?? []) as unknown as {
          id: string;
          trip_id: string;
          trips: { id: string; name: string; start_date: string; end_date: string; base_currency: string };
        }[];
        if (rows.length === 0) return json({ error: "You are not in any voyage yet" }, 404);
        const today = new Date().toISOString().slice(0, 10);
        const chosen =
          (tok.trip_id && rows.find((r) => r.trip_id === tok.trip_id)) ||
          rows.find((r) => r.trips.start_date <= today && r.trips.end_date >= today) ||
          [...rows].sort((a, b) => b.trips.start_date.localeCompare(a.trips.start_date))[0]!;

        const text = body.text ?? body.raw_text ?? "";
        const amount = parseAmount(body.amount ?? text);
        if (!amount) return json({ error: "Could not find an amount" }, 400);

        const base = (CURRENCY_CODES as readonly string[]).includes(chosen.trips.base_currency)
          ? (chosen.trips.base_currency as CurrencyCode)
          : "USD";
        const currency = body.currency
          ? detectCurrency(body.currency, base)
          : detectCurrency(`${String(body.amount ?? "")} ${text}`, base);

        const description = (
          body.description?.trim() ||
          body.merchant?.trim() ||
          parseMerchant(text) ||
          "Card payment"
        ).slice(0, 200);
        const category = guessCategory(`${description} ${text}`, body.category);
        const rawDate = body.date ?? body.timestamp;
        const when = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate) : new Date();
        const latitude = coord(body.lat, 90);
        const longitude = coord(body.lon, 180);
        const hasCoords = latitude !== null && longitude !== null;
        const locationName =
          body.location?.trim().slice(0, 200) || (hasCoords ? await placeName(latitude, longitude) : null);
        const personal = truthy(body.personal, true);

        const { data: expense, error } = await supabaseAdmin
          .from("expenses")
          .insert({
            trip_id: chosen.trip_id,
            description,
            category,
            date: when.toISOString(),
            original_cost: amount,
            original_currency: currency,
            created_by: tok.user_id,
            is_personal: personal,
            payment_method: body.payment_method ?? "card",
            latitude: hasCoords ? latitude : null,
            longitude: hasCoords ? longitude : null,
            location_name: locationName,
          })
          .select("id")
          .single();
        if (error || !expense) {
          console.error("webhook expense insert failed", error);
          return json({ error: "Could not save the expense" }, 500);
        }

        let splits: { expense_id: string; member_id: string; paid_amount: number; owed_amount: number }[];
        if (personal) {
          splits = [{ expense_id: expense.id, member_id: chosen.id, paid_amount: amount, owed_amount: amount }];
        } else {
          const { data: members } = await supabaseAdmin
            .from("trip_members")
            .select("id")
            .eq("trip_id", chosen.trip_id)
            .order("created_at");
          const ids = (members ?? []).map((m) => m.id);
          const cents = Math.round(amount * 100);
          const each = Math.floor(cents / ids.length);
          let rest = cents - each * ids.length;
          splits = ids.map((id) => {
            const owed = each + (rest-- > 0 ? 1 : 0);
            return {
              expense_id: expense.id,
              member_id: id,
              paid_amount: id === chosen.id ? amount : 0,
              owed_amount: owed / 100,
            };
          });
        }
        const { error: splitError } = await supabaseAdmin.from("expense_splits").insert(splits);
        if (splitError) {
          await supabaseAdmin.from("expenses").delete().eq("id", expense.id);
          console.error("webhook split insert failed", splitError);
          return json({ error: "Could not save the expense" }, 500);
        }

        await supabaseAdmin
          .from("webhook_tokens")
          .update({ last_used_at: new Date().toISOString() })
          .eq("id", tok.id);

        return json({
          ok: true,
          voyage: chosen.trips.name,
          description,
          amount,
          currency,
          category,
          personal,
          location: locationName,
        });
      },
    },
  },
});
