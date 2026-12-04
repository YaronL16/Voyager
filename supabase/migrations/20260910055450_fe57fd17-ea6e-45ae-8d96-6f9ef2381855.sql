CREATE OR REPLACE FUNCTION public.save_expense(_id uuid, _trip_id uuid, _description text, _category text, _date timestamp with time zone, _original_cost numeric, _original_currency text, _splits jsonb, _location_name text DEFAULT NULL::text, _latitude numeric DEFAULT NULL::numeric, _longitude numeric DEFAULT NULL::numeric, _receipt_path text DEFAULT NULL::text)
RETURNS uuid
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_expense_id uuid;
BEGIN
  IF _id IS NULL THEN
    INSERT INTO public.expenses (trip_id, description, category, date, original_cost, original_currency, location_name, latitude, longitude, receipt_path)
    VALUES (_trip_id, _description, _category, _date, _original_cost, _original_currency, _location_name, _latitude, _longitude, _receipt_path)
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
        receipt_path = _receipt_path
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