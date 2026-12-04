ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS is_personal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'card';

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_payment_method_check CHECK (payment_method IN ('card', 'cash'));

ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS global_budget numeric;

ALTER TABLE public.trip_members
  ADD COLUMN IF NOT EXISTS personal_budget numeric;

CREATE TABLE public.cash_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.trip_members(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  currency text NOT NULL,
  charged_amount numeric NOT NULL DEFAULT 0,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  note text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.cash_withdrawals TO authenticated;
GRANT ALL ON public.cash_withdrawals TO service_role;

ALTER TABLE public.cash_withdrawals ENABLE ROW LEVEL SECURITY;

CREATE POLICY cash_withdrawals_all_members ON public.cash_withdrawals
  FOR ALL TO authenticated
  USING (private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()))
  WITH CHECK (private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

CREATE INDEX cash_withdrawals_trip_id_idx ON public.cash_withdrawals (trip_id);

CREATE OR REPLACE FUNCTION public.save_expense(
  _id uuid,
  _trip_id uuid,
  _description text,
  _category text,
  _date timestamp with time zone,
  _original_cost numeric,
  _original_currency text,
  _splits jsonb,
  _location_name text DEFAULT NULL::text,
  _latitude numeric DEFAULT NULL::numeric,
  _longitude numeric DEFAULT NULL::numeric,
  _receipt_path text DEFAULT NULL::text,
  _is_personal boolean DEFAULT false,
  _payment_method text DEFAULT 'card'
)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_expense_id uuid;
BEGIN
  IF _id IS NULL THEN
    INSERT INTO public.expenses (trip_id, description, category, date, original_cost, original_currency, location_name, latitude, longitude, receipt_path, is_personal, payment_method)
    VALUES (_trip_id, _description, _category, _date, _original_cost, _original_currency, _location_name, _latitude, _longitude, _receipt_path, COALESCE(_is_personal, false), COALESCE(_payment_method, 'card'))
    RETURNING id INTO v_expense_id;
  ELSE
    UPDATE public.expenses
    SET description = _description,
        category = _category,
        date = _date,
        original_cost = _original_cost,
        original_currency = _original_currency,
        location_name = _location_name,
        latitude = _latitude,
        longitude = _longitude,
        receipt_path = _receipt_path,
        is_personal = COALESCE(_is_personal, false),
        payment_method = COALESCE(_payment_method, 'card')
    WHERE id = _id
    RETURNING id INTO v_expense_id;
    IF v_expense_id IS NULL THEN
      RAISE EXCEPTION 'Expense not found';
    END IF;
    DELETE FROM public.expense_splits WHERE expense_splits.expense_id = _id;
  END IF;

  INSERT INTO public.expense_splits (expense_id, member_id, paid_amount, owed_amount)
  SELECT v_expense_id,
         (s->>'memberId')::uuid,
         COALESCE((s->>'paidAmount')::numeric, 0),
         COALESCE((s->>'owedAmount')::numeric, 0)
  FROM jsonb_array_elements(_splits) AS s;

  RETURN v_expense_id;
END;
$function$;
