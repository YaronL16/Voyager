import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SUPERADMIN_EMAILS = ["lavyaron@gmail.com", "lavyaron@cs.colman.ac.il"];

function emailOf(claims: unknown): string | null {
  const email = (claims as { email?: unknown } | null)?.email;
  return typeof email === "string" ? email.toLowerCase() : null;
}

/**
 * True when the caller holds the platform `superadmin` role.
 * Accounts on the allowlist are granted the role on first check, so a brand new
 * sign-up with one of those emails becomes admin automatically.
 */
async function resolveIsAdmin(context: {
  supabase: { from: (t: string) => any };
  userId: string;
  claims: unknown;
}): Promise<boolean> {
  const { data } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .eq("role", "superadmin")
    .maybeSingle();
  if (data) return true;

  const email = emailOf(context.claims);
  if (!email || !SUPERADMIN_EMAILS.includes(email)) return false;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: user } = await supabaseAdmin.auth.admin.getUserById(context.userId);
  if (!user?.user || (user.user.email ?? "").toLowerCase() !== email) return false;

  await supabaseAdmin
    .from("user_roles")
    .insert({ user_id: context.userId, role: "superadmin" });
  return true;
}

export const isPlatformAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<boolean> => resolveIsAdmin(context as never));

export interface AdminTripRow {
  id: string;
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  baseCurrency: string;
  createdAt: string;
  creatorEmail: string;
  memberCount: number;
  expenseCount: number;
  totalSpend: number;
}

export interface AdminOverview {
  totalTrips: number;
  totalUsers: number;
  totalExpenses: number;
  trips: AdminTripRow[];
}

export const fetchAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOverview> => {
    const admin = await resolveIsAdmin(context as never);
    if (!admin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [tripsRes, membersRes, expensesRes, usersRes] = await Promise.all([
      supabaseAdmin
        .from("trips")
        .select("id, name, destination, start_date, end_date, base_currency, created_by, created_at")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("trip_members").select("trip_id"),
      supabaseAdmin.from("expenses").select("trip_id, original_cost"),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    if (tripsRes.error) throw new Error(tripsRes.error.message);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (expensesRes.error) throw new Error(expensesRes.error.message);

    const emailById = new Map<string, string>();
    for (const u of usersRes.data?.users ?? []) emailById.set(u.id, u.email ?? "—");

    const memberCounts = new Map<string, number>();
    for (const m of membersRes.data ?? [])
      memberCounts.set(m.trip_id, (memberCounts.get(m.trip_id) ?? 0) + 1);

    const expenseCounts = new Map<string, number>();
    const spend = new Map<string, number>();
    for (const e of expensesRes.data ?? []) {
      expenseCounts.set(e.trip_id, (expenseCounts.get(e.trip_id) ?? 0) + 1);
      spend.set(e.trip_id, (spend.get(e.trip_id) ?? 0) + Number(e.original_cost));
    }

    const trips: AdminTripRow[] = (tripsRes.data ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      destination: t.destination,
      startDate: t.start_date,
      endDate: t.end_date,
      baseCurrency: t.base_currency,
      createdAt: t.created_at,
      creatorEmail: emailById.get(t.created_by) ?? "—",
      memberCount: memberCounts.get(t.id) ?? 0,
      expenseCount: expenseCounts.get(t.id) ?? 0,
      totalSpend: spend.get(t.id) ?? 0,
    }));

    return {
      totalTrips: trips.length,
      totalUsers: usersRes.data?.users.length ?? 0,
      totalExpenses: expensesRes.data?.length ?? 0,
      trips,
    };
  });
