-- ============ tables ============
CREATE TABLE public.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  destination text NOT NULL DEFAULT '',
  start_date date NOT NULL,
  end_date date NOT NULL,
  base_currency text NOT NULL DEFAULT 'USD'
    CHECK (base_currency IN ('USD','EUR','ILS','CAD','AUD','NPR','JPY','TWD','NZD','AED','SGD','PHP','THB')),
  invite_code text NOT NULL UNIQUE DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.trip_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id uuid,
  name text NOT NULL,
  avatar text NOT NULL DEFAULT '?',
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX trip_members_unique_user ON public.trip_members(trip_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX trip_members_trip_idx ON public.trip_members(trip_id);
CREATE INDEX trip_members_user_idx ON public.trip_members(user_id);

CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  description text NOT NULL,
  category text NOT NULL DEFAULT 'Other'
    CHECK (category IN ('Food & Dining','Transport','Lodging','Activities','Shopping','Groceries','Other')),
  date timestamptz NOT NULL DEFAULT now(),
  original_cost numeric(14,4) NOT NULL,
  original_currency text NOT NULL
    CHECK (original_currency IN ('USD','EUR','ILS','CAD','AUD','NPR','JPY','TWD','NZD','AED','SGD','PHP','THB')),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX expenses_trip_idx ON public.expenses(trip_id);

CREATE TABLE public.expense_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.trip_members(id) ON DELETE CASCADE,
  paid_amount numeric(14,4) NOT NULL DEFAULT 0,
  owed_amount numeric(14,4) NOT NULL DEFAULT 0
);
CREATE INDEX expense_splits_expense_idx ON public.expense_splits(expense_id);

CREATE TABLE public.settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  from_member_id uuid NOT NULL REFERENCES public.trip_members(id) ON DELETE CASCADE,
  to_member_id uuid NOT NULL REFERENCES public.trip_members(id) ON DELETE CASCADE,
  amount numeric(14,4) NOT NULL,
  currency text NOT NULL
    CHECK (currency IN ('USD','EUR','ILS','CAD','AUD','NPR','JPY','TWD','NZD','AED','SGD','PHP','THB')),
  settled_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid NOT NULL DEFAULT auth.uid()
);
CREATE INDEX settlements_trip_idx ON public.settlements(trip_id);

-- ============ grants ============
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trips TO authenticated;
GRANT ALL ON public.trips TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trip_members TO authenticated;
GRANT ALL ON public.trip_members TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expense_splits TO authenticated;
GRANT ALL ON public.expense_splits TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.settlements TO authenticated;
GRANT ALL ON public.settlements TO service_role;

-- ============ helper functions ============
CREATE OR REPLACE FUNCTION public.is_trip_member(_trip_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.trip_members WHERE trip_id = _trip_id AND user_id = _user_id);
$$;

CREATE OR REPLACE FUNCTION public.is_trip_admin(_trip_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.trip_members
    WHERE trip_id = _trip_id AND user_id = _user_id AND role = 'admin'
  ) OR EXISTS (
    SELECT 1 FROM public.trips WHERE id = _trip_id AND created_by = _user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_expense_member(_expense_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.expenses e
    JOIN public.trip_members m ON m.trip_id = e.trip_id
    WHERE e.id = _expense_id AND m.user_id = _user_id
  );
$$;

-- ============ RLS ============
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "trips_select_members" ON public.trips FOR SELECT TO authenticated
  USING (public.is_trip_member(id, auth.uid()) OR created_by = auth.uid());
CREATE POLICY "trips_insert_own" ON public.trips FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());
CREATE POLICY "trips_update_admin" ON public.trips FOR UPDATE TO authenticated
  USING (public.is_trip_admin(id, auth.uid()))
  WITH CHECK (public.is_trip_admin(id, auth.uid()));
CREATE POLICY "trips_delete_admin" ON public.trips FOR DELETE TO authenticated
  USING (public.is_trip_admin(id, auth.uid()));

CREATE POLICY "members_select" ON public.trip_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_trip_member(trip_id, auth.uid()));
CREATE POLICY "members_insert_admin" ON public.trip_members FOR INSERT TO authenticated
  WITH CHECK (public.is_trip_admin(trip_id, auth.uid()));
CREATE POLICY "members_update" ON public.trip_members FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_trip_admin(trip_id, auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_trip_admin(trip_id, auth.uid()));
CREATE POLICY "members_delete_admin" ON public.trip_members FOR DELETE TO authenticated
  USING (public.is_trip_admin(trip_id, auth.uid()));

CREATE POLICY "expenses_all_members" ON public.expenses FOR ALL TO authenticated
  USING (public.is_trip_member(trip_id, auth.uid()))
  WITH CHECK (public.is_trip_member(trip_id, auth.uid()));

CREATE POLICY "splits_all_members" ON public.expense_splits FOR ALL TO authenticated
  USING (public.is_expense_member(expense_id, auth.uid()))
  WITH CHECK (public.is_expense_member(expense_id, auth.uid()));

CREATE POLICY "settlements_all_members" ON public.settlements FOR ALL TO authenticated
  USING (public.is_trip_member(trip_id, auth.uid()))
  WITH CHECK (public.is_trip_member(trip_id, auth.uid()));

-- ============ atomic expense save ============
CREATE OR REPLACE FUNCTION public.save_expense(
  _id uuid,
  _trip_id uuid,
  _description text,
  _category text,
  _date timestamptz,
  _original_cost numeric,
  _original_currency text,
  _splits jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  expense_id uuid;
BEGIN
  IF _id IS NULL THEN
    INSERT INTO public.expenses (trip_id, description, category, date, original_cost, original_currency)
    VALUES (_trip_id, _description, _category, _date, _original_cost, _original_currency)
    RETURNING id INTO expense_id;
  ELSE
    UPDATE public.expenses
    SET description = _description,
        category = _category,
        date = _date,
        original_cost = _original_cost,
        original_currency = _original_currency
    WHERE id = _id
    RETURNING id INTO expense_id;
    IF expense_id IS NULL THEN
      RAISE EXCEPTION 'Expense not found';
    END IF;
    DELETE FROM public.expense_splits WHERE expense_id = _id;
  END IF;

  INSERT INTO public.expense_splits (expense_id, member_id, paid_amount, owed_amount)
  SELECT expense_id,
         (s->>'memberId')::uuid,
         COALESCE((s->>'paidAmount')::numeric, 0),
         COALESCE((s->>'owedAmount')::numeric, 0)
  FROM jsonb_array_elements(_splits) AS s;

  RETURN expense_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_expense(uuid, uuid, text, text, timestamptz, numeric, text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.save_expense(uuid, uuid, text, text, timestamptz, numeric, text, jsonb) TO authenticated;