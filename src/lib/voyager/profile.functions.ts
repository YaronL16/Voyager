import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface UserProfile {
  email: string;
  joinedAt: string;
  fullName: string;
  tripCount: number;
  expenseCount: number;
  adminTripCount: number;
  isPlatformAdmin: boolean;
}

export interface MyNameState {
  /** Saved display name, empty when the user has not confirmed one yet. */
  fullName: string;
  /** Name suggested by the auth provider (Google), when available. */
  metadataName: string;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "?";
  return parts.map((p) => [...p][0]!.toUpperCase()).join("");
}

export const getMyNameState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyNameState> => {
    const { supabase, userId } = context;
    const [profileRes, userRes] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
      supabase.auth.getUser(),
    ]);
    const meta = (userRes.data.user?.user_metadata ?? {}) as Record<string, unknown>;
    const metadataName =
      [meta["full_name"], meta["name"], meta["display_name"]].find(
        (v): v is string => typeof v === "string" && v.trim().length > 0,
      ) ?? "";
    return {
      fullName: (profileRes.data?.full_name ?? "").trim(),
      metadataName: metadataName.trim(),
    };
  });

export const setMyFullName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { fullName: string }) => input)
  .handler(async ({ data, context }): Promise<{ fullName: string }> => {
    const { supabase, userId } = context;
    const fullName = data.fullName.trim().replace(/\s+/g, " ");
    if (fullName.length < 2) throw new Error("Please enter your full name");

    const upsert = await supabase
      .from("profiles")
      .upsert({ id: userId, full_name: fullName }, { onConflict: "id" });
    if (upsert.error) throw new Error(upsert.error.message);

    const members = await supabase
      .from("trip_members")
      .update({ name: fullName, avatar: initialsOf(fullName) })
      .eq("user_id", userId);
    if (members.error) throw new Error(members.error.message);

    return { fullName };
  });

export const getUserProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserProfile> => {
    const { supabase, userId, claims } = context;
    const email =
      (claims as { email?: string } | null)?.email ??
      (await supabase.auth.getUser()).data.user?.email ??
      "";
    const joinedAt =
      ((claims as { created_at?: string } | null)?.created_at as string | undefined) ??
      (await supabase.auth.getUser()).data.user?.created_at ??
      "";

    const [membersRes, rolesRes, tripsRes, expensesRes, profileRes] = await Promise.all([
      supabase.from("trip_members").select("trip_id, role").eq("user_id", userId),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("trips").select("id", { count: "exact", head: true }),
      supabase
        .from("expenses")
        .select("id", { count: "exact", head: true })
        .eq("created_by", userId),
      supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    ]);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (tripsRes.error) throw new Error(tripsRes.error.message);
    if (expensesRes.error) throw new Error(expensesRes.error.message);

    const isPlatformAdmin = (rolesRes.data ?? []).some((r) => r.role === "superadmin");

    const memberTripIds = [...new Set((membersRes.data ?? []).map((m) => m.trip_id))];
    const tripCount = Math.max(memberTripIds.length, tripsRes.count ?? 0);
    const expenseCount = expensesRes.count ?? 0;

    const { count: createdCount } = await supabase
      .from("trips")
      .select("id", { count: "exact", head: true })
      .eq("created_by", userId);

    const ownedAdminTrips = new Set(
      (membersRes.data ?? []).filter((m) => m.role === "admin").map((m) => m.trip_id),
    );
    const adminTripCount = isPlatformAdmin
      ? tripCount
      : Math.max(ownedAdminTrips.size, createdCount ?? 0);

    return {
      email,
      joinedAt,
      fullName: (profileRes.data?.full_name ?? "").trim(),
      tripCount,
      expenseCount,
      adminTripCount,
      isPlatformAdmin,

    };
  });
