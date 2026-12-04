import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hashWebhookToken, newWebhookToken } from "./webhook-parse";

export interface WebhookStatus {
  hasToken: boolean;
  hint: string;
  tripId: string | null;
  lastUsedAt: string | null;
}

export const getWebhookStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WebhookStatus> => {
    const { data } = await context.supabase
      .from("webhook_tokens")
      .select("token_hint, trip_id, last_used_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    return {
      hasToken: !!data,
      hint: data?.token_hint ?? "",
      tripId: data?.trip_id ?? null,
      lastUsedAt: data?.last_used_at ?? null,
    };
  });

/** Creates (or replaces) the caller's automation key. The plain key is returned only once. */
export const createWebhookToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tripId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const token = newWebhookToken();
    const token_hash = await hashWebhookToken(token);
    const { error } = await context.supabase.from("webhook_tokens").upsert(
      {
        user_id: context.userId,
        token_hash,
        token_hint: token.slice(-4),
        trip_id: data.tripId,
        created_at: new Date().toISOString(),
        last_used_at: null,
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    return { token };
  });

export const setWebhookTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tripId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("webhook_tokens")
      .update({ trip_id: data.tripId })
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const revokeWebhookToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("webhook_tokens")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
