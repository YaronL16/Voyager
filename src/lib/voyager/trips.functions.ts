import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { formatMoney } from "./currencies";
import { formatShortName } from "./name";
import type {
  CashWithdrawal,
  Category,
  CurrencyCode,
  Expense,
  Member,
  MemberRole,
  PaymentMethod,
  Settlement,
  Split,
  Trip,
} from "./types";

interface TripRow {
  id: string;
  name: string;
  destination: string;
  start_date: string;
  end_date: string;
  base_currency: string;
  invite_code: string;
  created_by: string;
  global_budget: number | string | null;
  simplify_debts: boolean | null;
}

interface MemberRow {
  id: string;
  trip_id: string;
  user_id: string | null;
  name: string;
  avatar: string;
  role: string;
  created_at: string;
  personal_budget: number | string | null;
}

export interface TripWithMeta extends Trip {
  inviteCode: string;
  myMemberId: string | null;
}

export interface VoyagerSnapshot {
  trips: TripWithMeta[];
  expenses: Expense[];
  settlements: Settlement[];
  withdrawals: CashWithdrawal[];
}

function toMember(row: MemberRow): Member {
  return {
    id: row.id,
    name: row.name,
    avatar: row.avatar,
    role: row.role as MemberRole,
  };
}

export const fetchSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<VoyagerSnapshot> => {
    const { supabase, userId } = context;

    const { data: tripRows, error: tripError } = await supabase
      .from("trips")
      .select(
        "id, name, destination, start_date, end_date, base_currency, invite_code, created_by, global_budget, simplify_debts",
      )
      .order("created_at", { ascending: true });

    if (tripError) throw new Error(tripError.message);

    const trips = (tripRows ?? []) as TripRow[];
    if (trips.length === 0) return { trips: [], expenses: [], settlements: [], withdrawals: [] };
    const tripIds = trips.map((t) => t.id);

    const [membersRes, expensesRes, splitsRes, settlementsRes, withdrawalsRes] = await Promise.all([
      supabase
        .from("trip_members")
        .select("id, trip_id, user_id, name, avatar, role, created_at, personal_budget")
        .in("trip_id", tripIds)
        .order("created_at", { ascending: true }),
      supabase
        .from("expenses")
        .select(
          "id, trip_id, description, category, date, original_cost, original_currency, location_name, latitude, longitude, receipt_path, is_personal, payment_method",
        )
        .in("trip_id", tripIds),
      supabase.from("expense_splits").select("expense_id, member_id, paid_amount, owed_amount"),
      supabase
        .from("settlements")
        .select("id, trip_id, from_member_id, to_member_id, amount, currency, settled_at, note")
        .in("trip_id", tripIds)
        .order("settled_at", { ascending: false }),

      supabase
        .from("cash_withdrawals")
        .select(
          "id, trip_id, member_id, amount, currency, charged_amount, charged_currency, occurred_at, note",
        )
        .in("trip_id", tripIds)
        .order("occurred_at", { ascending: false }),
    ]);

    for (const res of [membersRes, expensesRes, splitsRes, settlementsRes, withdrawalsRes]) {
      if (res.error) throw new Error(res.error.message);
    }

    const memberRows = (membersRes.data ?? []) as MemberRow[];
    const splitsByExpense = new Map<string, Split[]>();
    for (const row of splitsRes.data ?? []) {
      const list = splitsByExpense.get(row.expense_id) ?? [];
      list.push({
        memberId: row.member_id,
        paidAmount: Number(row.paid_amount),
        owedAmount: Number(row.owed_amount),
      });
      splitsByExpense.set(row.expense_id, list);
    }

    const tripsOut: TripWithMeta[] = trips.map((t) => {
      const members = memberRows.filter((m) => m.trip_id === t.id);
      const admin = members.find((m) => m.role === "admin");
      const mine = members.find((m) => m.user_id === userId);
      return {
        id: t.id,
        name: t.name,
        destination: t.destination,
        startDate: t.start_date,
        endDate: t.end_date,
        baseCurrency: t.base_currency as CurrencyCode,
        adminId: admin?.id ?? "",
        // A personal budget is private: only ever sent for the caller's own row.
        members: members.map((m) => ({
          ...toMember(m),
          personalBudget:
            m.user_id === userId && m.personal_budget !== null ? Number(m.personal_budget) : null,
        })),
        globalBudget: t.global_budget === null ? null : Number(t.global_budget),
        simplifyDebts: t.simplify_debts ?? true,

        inviteCode: t.invite_code,
        myMemberId: mine?.id ?? null,
      };
    });

    const expenseRows = (expensesRes.data ?? []) as {
      id: string;
      trip_id: string;
      description: string;
      category: string;
      date: string;
      original_cost: number | string;
      original_currency: string;
      location_name: string | null;
      latitude: number | string | null;
      longitude: number | string | null;
      receipt_path: string | null;
      is_personal: boolean | null;
      payment_method: string | null;
    }[];

    // Short-lived signed URLs so the private receipts bucket can be rendered directly.
    const receiptPaths = expenseRows
      .map((e) => e.receipt_path)
      .filter((p): p is string => Boolean(p));
    const signedByPath = new Map<string, string>();
    if (receiptPaths.length > 0) {
      const { data: signed } = await supabase.storage
        .from("receipts")
        .createSignedUrls(receiptPaths, 60 * 60);
      for (const item of signed ?? []) {
        if (item.path && item.signedUrl) signedByPath.set(item.path, item.signedUrl);
      }
    }

    const expenses: Expense[] = expenseRows.map((e) => ({
      id: e.id,
      tripId: e.trip_id,
      description: e.description,
      category: e.category as Category,
      date: e.date,
      originalCost: Number(e.original_cost),
      originalCurrency: e.original_currency as CurrencyCode,
      splits: splitsByExpense.get(e.id) ?? [],
      isPersonal: Boolean(e.is_personal),
      paymentMethod: (e.payment_method === "cash" ? "cash" : "card") as PaymentMethod,
      locationName: e.location_name,
      latitude: e.latitude === null ? null : Number(e.latitude),
      longitude: e.longitude === null ? null : Number(e.longitude),
      receiptPath: e.receipt_path,
      receiptUrl: e.receipt_path ? (signedByPath.get(e.receipt_path) ?? null) : null,
    }));

    const settlements: Settlement[] = (settlementsRes.data ?? []).map((s) => ({
      id: s.id,
      tripId: s.trip_id,
      fromId: s.from_member_id,
      toId: s.to_member_id,
      amount: Number(s.amount),
      currency: s.currency as CurrencyCode,
      settledAt: s.settled_at,
      note: s.note ?? null,
    }));

    const withdrawals: CashWithdrawal[] = (withdrawalsRes.data ?? []).map((w) => ({
      id: w.id,
      tripId: w.trip_id,
      memberId: w.member_id,
      amount: Number(w.amount),
      currency: w.currency as CurrencyCode,
      chargedAmount: Number(w.charged_amount),
      chargedCurrency: (w.charged_currency as CurrencyCode | null) ?? null,
      occurredAt: w.occurred_at,
      note: w.note,
    }));

    return { trips: tripsOut, expenses, settlements, withdrawals };
  });

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

export const createTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      name: string;
      destination: string;
      startDate: string;
      endDate: string;
      baseCurrency: CurrencyCode;
      adminName: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: trip, error } = await supabase
      .from("trips")
      .insert({
        name: data.name,
        destination: data.destination,
        start_date: data.startDate,
        end_date: data.endDate,
        base_currency: data.baseCurrency,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error || !trip) throw new Error(error?.message ?? "Could not create the voyage");

    const { error: memberError } = await supabase.from("trip_members").insert({
      trip_id: trip.id,
      user_id: userId,
      name: data.adminName,
      avatar: initials(data.adminName),
      role: "admin",
    });
    if (memberError) throw new Error(memberError.message);

    return { tripId: trip.id as string };
  });

export const updateTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      tripId: string;
      name?: string;
      destination?: string;
      startDate?: string;
      endDate?: string;
      baseCurrency?: CurrencyCode;
      globalBudget?: number | null;
      simplifyDebts?: boolean;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const patch: {
      name?: string;
      destination?: string;
      start_date?: string;
      end_date?: string;
      base_currency?: string;
      global_budget?: number | null;
      simplify_debts?: boolean;
    } = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.destination !== undefined) patch.destination = data.destination;
    if (data.startDate !== undefined) patch.start_date = data.startDate;
    if (data.endDate !== undefined) patch.end_date = data.endDate;
    if (data.baseCurrency !== undefined) patch.base_currency = data.baseCurrency;
    if (data.globalBudget !== undefined) patch.global_budget = data.globalBudget;
    if (data.simplifyDebts !== undefined) patch.simplify_debts = data.simplifyDebts;

    if (Object.keys(patch).length === 0) return { ok: true };

    const { error } = await context.supabase.from("trips").update(patch).eq("id", data.tripId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tripId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("trips").delete().eq("id", data.tripId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tripId: string; name: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: inserted, error } = await context.supabase
      .from("trip_members")
      .insert({
        trip_id: data.tripId,
        name: data.name,
        avatar: initials(data.name),
        role: "member",
      })
      .select("id")
      .single();
    if (error || !inserted) throw new Error(error?.message ?? "Could not add that traveller");
    return { ok: true, memberId: inserted.id as string };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { memberId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("trip_members").delete().eq("id", data.memberId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string | null;
      tripId: string;
      description: string;
      category: Category;
      date: string;
      originalCost: number;
      originalCurrency: CurrencyCode;
      splits: Split[];
      isPersonal?: boolean;
      paymentMethod?: PaymentMethod;
      locationName?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      receiptPath?: string | null;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const priorMemberIds = data.id ? await expenseMemberIds(context.supabase, data.id) : [];
    const { error } = await context.supabase.rpc("save_expense", {
      _id: data.id as unknown as string,
      _trip_id: data.tripId,
      _description: data.description,
      _category: data.category,
      _date: data.date,
      _original_cost: data.originalCost,
      _original_currency: data.originalCurrency,
      _splits: data.splits.map((s) => ({ ...s })),
      _location_name: data.locationName ?? null,
      _latitude: data.latitude ?? null,
      _longitude: data.longitude ?? null,
      _receipt_path: data.receiptPath ?? null,
      _is_personal: data.isPersonal ?? false,
      _payment_method: data.paymentMethod ?? "card",
    } as never);
    if (error) throw new Error(error.message);
    try {
      const memberIds = new Set(
        data.splits
          .filter((s) => (s.paidAmount ?? 0) > 0 || (s.owedAmount ?? 0) > 0)
          .map((s) => s.memberId),
      );
      for (const id of priorMemberIds) memberIds.add(id);
      await notifyExpenseChange(context.supabase, context.userId, {
        tripId: data.tripId,
        memberIds: [...memberIds],
        type: data.id ? "expense_updated" : "expense_created",
        description: data.description,
        amountLabel: formatMoney(data.originalCost, data.originalCurrency),
      });
    } catch (e) {
      console.error("notify failed", e);
    }
    return { ok: true };
  });

type NotifyClient = { from: any; rpc: any };

async function notifyExpenseChange(
  supabase: NotifyClient,
  userId: string,
  input: {
    tripId: string;
    memberIds: string[];
    type: "expense_created" | "expense_updated" | "expense_deleted";
    description: string;
    amountLabel: string;
  },
) {
  if (input.memberIds.length === 0) return;
  const { data: members } = await supabase
    .from("trip_members")
    .select("id, user_id, name")
    .eq("trip_id", input.tripId);
  const rows = (members ?? []) as { id: string; user_id: string | null; name: string }[];
  const actor = rows.find((m) => m.user_id === userId);
  const actorName = actor ? formatShortName(actor.name) : "Someone";
  const userIds = rows
    .filter((m) => input.memberIds.includes(m.id) && m.user_id && m.user_id !== userId)
    .map((m) => m.user_id as string);
  if (userIds.length === 0) return;
  const verb =
    input.type === "expense_created" ? "added" : input.type === "expense_updated" ? "updated" : "removed";
  await supabase.rpc("notify_trip_users", {
    _trip_id: input.tripId,
    _user_ids: userIds,
    _type: input.type,
    _title: `${actorName} ${verb} "${input.description}"`,
    _body: `${input.amountLabel} · an expense you're part of`,
  });
}

async function expenseMemberIds(supabase: NotifyClient, expenseId: string): Promise<string[]> {
  const { data } = await supabase
    .from("expense_splits")
    .select("member_id, paid_amount, owed_amount")
    .eq("expense_id", expenseId);
  return ((data ?? []) as { member_id: string; paid_amount: number; owed_amount: number }[])
    .filter((s) => Number(s.paid_amount) > 0 || Number(s.owed_amount) > 0)
    .map((s) => s.member_id);
}

export const setPersonalBudget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tripId: string; budget: number | null }) => input)
  .handler(async ({ data, context }) => {
    // Scoped to the caller's own member row, so nobody can set another
    // traveller's private budget.
    const { data: updated, error } = await context.supabase
      .from("trip_members")
      .update({ personal_budget: data.budget })
      .eq("trip_id", data.tripId)
      .eq("user_id", context.userId)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!updated) throw new Error("You're not a traveller on this voyage");
    return { ok: true };
  });

export const saveCashWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id?: string | null;
      tripId: string;
      memberId: string;
      amount: number;
      currency: CurrencyCode;
      chargedAmount: number;
      chargedCurrency?: CurrencyCode | null;
      occurredAt: string;
      note?: string | null;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const fields = {
      trip_id: data.tripId,
      member_id: data.memberId,
      amount: data.amount,
      currency: data.currency,
      charged_amount: data.chargedAmount,
      charged_currency: data.chargedCurrency ?? null,
      occurred_at: data.occurredAt,
      note: data.note ?? null,
    };
    if (data.id) {
      const { error } = await context.supabase
        .from("cash_withdrawals")
        .update(fields)
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    const { error } = await context.supabase
      .from("cash_withdrawals")
      .insert({ ...fields, created_by: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteCashWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { withdrawalId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("cash_withdrawals")
      .delete()
      .eq("id", data.withdrawalId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { expenseId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: before } = await context.supabase
      .from("expenses")
      .select("trip_id, description, original_cost, original_currency")
      .eq("id", data.expenseId)
      .maybeSingle();
    const priorMemberIds = await expenseMemberIds(context.supabase, data.expenseId);
    const { error } = await context.supabase.from("expenses").delete().eq("id", data.expenseId);
    if (error) throw new Error(error.message);
    if (before) {
      try {
        await notifyExpenseChange(context.supabase, context.userId, {
          tripId: before.trip_id,
          memberIds: priorMemberIds,
          type: "expense_deleted",
          description: before.description,
          amountLabel: formatMoney(
            Number(before.original_cost),
            before.original_currency as CurrencyCode,
          ),
        });
      } catch (e) {
        console.error("notify failed", e);
      }
    }
    return { ok: true };
  });

export const addSettlement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      tripId: string;
      fromId: string;
      toId: string;
      amount: number;
      currency: CurrencyCode;
      settledAt?: string | null;
      note?: string | null;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("settlements").insert({
      trip_id: data.tripId,
      from_member_id: data.fromId,
      to_member_id: data.toId,
      amount: data.amount,
      currency: data.currency,
      ...(data.settledAt ? { settled_at: data.settledAt } : {}),
      note: data.note ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateSettlement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      settlementId: string;
      fromId?: string;
      toId?: string;
      amount?: number;
      currency?: CurrencyCode;
      settledAt?: string;
      note?: string | null;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const patch: {
      from_member_id?: string;
      to_member_id?: string;
      amount?: number;
      currency?: string;
      settled_at?: string;
      note?: string | null;
    } = {};
    if (data.fromId !== undefined) patch.from_member_id = data.fromId;
    if (data.toId !== undefined) patch.to_member_id = data.toId;
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.currency !== undefined) patch.currency = data.currency;
    if (data.settledAt !== undefined) patch.settled_at = data.settledAt;
    if (data.note !== undefined) patch.note = data.note;
    if (Object.keys(patch).length === 0) return { ok: true };

    const { error } = await context.supabase
      .from("settlements")
      .update(patch)
      .eq("id", data.settlementId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteSettlement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { settlementId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("settlements")
      .delete()
      .eq("id", data.settlementId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const clearSettlements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tripId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("settlements")
      .delete()
      .eq("trip_id", data.tripId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface InviteInfo {
  tripId: string;
  tripName: string;
  destination: string;
  alreadyMember: boolean;
  openMembers: { id: string; name: string }[];
  myName: string;
}

export const lookupInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => input)
  .handler(async ({ data, context }): Promise<InviteInfo> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim().toUpperCase();
    const { data: trip, error } = await supabaseAdmin
      .from("trips")
      .select("id, name, destination")
      .eq("invite_code", code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!trip) throw new Error("That invite code doesn't match any voyage");

    const { data: members, error: memberError } = await supabaseAdmin
      .from("trip_members")
      .select("id, name, user_id")
      .eq("trip_id", trip.id)
      .order("created_at", { ascending: true });
    if (memberError) throw new Error(memberError.message);

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", context.userId)
      .maybeSingle();

    return {
      tripId: trip.id,
      tripName: trip.name,
      destination: trip.destination,
      alreadyMember: (members ?? []).some((m) => m.user_id === context.userId),
      openMembers: (members ?? [])
        .filter((m) => !m.user_id)
        .map((m) => ({ id: m.id, name: m.name })),
      myName: (profile?.full_name ?? "").trim(),
    };
  });

export const joinTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string; memberId?: string; name?: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim().toUpperCase();
    const { data: trip, error } = await supabaseAdmin
      .from("trips")
      .select("id")
      .eq("invite_code", code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!trip) throw new Error("That invite code doesn't match any voyage");

    const { data: existing } = await supabaseAdmin
      .from("trip_members")
      .select("id")
      .eq("trip_id", trip.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existing) return { tripId: trip.id as string };

    // Platform admins get full trip-admin rights on any trip they join.
    const { data: platformRole } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "superadmin")
      .maybeSingle();
    const joinRole = platformRole ? "admin" : "member";

    if (data.memberId) {
      // Rename the claimed traveller to the joining user's own name, so every
      // expense, split and settlement referencing that member shows them.
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("full_name")
        .eq("id", context.userId)
        .maybeSingle();
      const claimName = (data.name ?? "").trim() || (profile?.full_name ?? "").trim();

      const patch: { user_id: string; role: string; name?: string; avatar?: string } = {
        user_id: context.userId,
        role: joinRole,
      };
      if (claimName) {
        patch.name = claimName;
        patch.avatar = initials(claimName);
      }

      const { data: claimed, error: claimError } = await supabaseAdmin
        .from("trip_members")
        .update(patch)
        .eq("id", data.memberId)
        .eq("trip_id", trip.id)
        .is("user_id", null)
        .select("id")
        .maybeSingle();
      if (claimError) throw new Error(claimError.message);
      if (!claimed) throw new Error("Someone already claimed that traveller");
      return { tripId: trip.id as string };
    }

    const name = (data.name ?? "").trim();
    if (!name) throw new Error("Please enter your name");
    const { error: insertError } = await supabaseAdmin.from("trip_members").insert({
      trip_id: trip.id,
      user_id: context.userId,
      name,
      avatar: initials(name),
      role: joinRole,
    });
    if (insertError) throw new Error(insertError.message);
    return { tripId: trip.id as string };
  });

export const regenerateInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tripId: string }) => input)
  .handler(async ({ data, context }) => {
    const code = Math.random().toString(36).slice(2, 10).toUpperCase();
    const { error } = await context.supabase
      .from("trips")
      .update({ invite_code: code })
      .eq("id", data.tripId);
    if (error) throw new Error(error.message);
    return { code };
  });
