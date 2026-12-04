CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_trip_member(_trip_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.trip_members WHERE trip_id = _trip_id AND user_id = _user_id); $$;

CREATE OR REPLACE FUNCTION private.is_trip_admin(_trip_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.trip_members WHERE trip_id = _trip_id AND user_id = _user_id AND role = 'admin')
   OR EXISTS (SELECT 1 FROM public.trips WHERE id = _trip_id AND created_by = _user_id); $$;

CREATE OR REPLACE FUNCTION private.is_expense_member(_expense_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.expenses e JOIN public.trip_members m ON m.trip_id = e.trip_id WHERE e.id = _expense_id AND m.user_id = _user_id); $$;

REVOKE ALL ON FUNCTION private.is_trip_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_trip_admin(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_expense_member(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_trip_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_trip_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_expense_member(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS splits_all_members ON public.expense_splits;
CREATE POLICY splits_all_members ON public.expense_splits FOR ALL TO authenticated
  USING (private.is_expense_member(expense_id, auth.uid()))
  WITH CHECK (private.is_expense_member(expense_id, auth.uid()));

DROP POLICY IF EXISTS expenses_all_members ON public.expenses;
CREATE POLICY expenses_all_members ON public.expenses FOR ALL TO authenticated
  USING (private.is_trip_member(trip_id, auth.uid()))
  WITH CHECK (private.is_trip_member(trip_id, auth.uid()));

DROP POLICY IF EXISTS settlements_all_members ON public.settlements;
CREATE POLICY settlements_all_members ON public.settlements FOR ALL TO authenticated
  USING (private.is_trip_member(trip_id, auth.uid()))
  WITH CHECK (private.is_trip_member(trip_id, auth.uid()));

DROP POLICY IF EXISTS members_delete_admin ON public.trip_members;
CREATE POLICY members_delete_admin ON public.trip_members FOR DELETE TO authenticated
  USING (private.is_trip_admin(trip_id, auth.uid()));

DROP POLICY IF EXISTS members_insert_admin ON public.trip_members;
CREATE POLICY members_insert_admin ON public.trip_members FOR INSERT TO authenticated
  WITH CHECK (private.is_trip_admin(trip_id, auth.uid()));

DROP POLICY IF EXISTS members_select ON public.trip_members;
CREATE POLICY members_select ON public.trip_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_trip_member(trip_id, auth.uid()));

DROP POLICY IF EXISTS members_update ON public.trip_members;
CREATE POLICY members_update ON public.trip_members FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR private.is_trip_admin(trip_id, auth.uid()))
  WITH CHECK (user_id = auth.uid() OR private.is_trip_admin(trip_id, auth.uid()));

DROP POLICY IF EXISTS trips_delete_admin ON public.trips;
CREATE POLICY trips_delete_admin ON public.trips FOR DELETE TO authenticated
  USING (private.is_trip_admin(id, auth.uid()));

DROP POLICY IF EXISTS trips_select_members ON public.trips;
CREATE POLICY trips_select_members ON public.trips FOR SELECT TO authenticated
  USING (private.is_trip_member(id, auth.uid()) OR created_by = auth.uid());

DROP POLICY IF EXISTS trips_update_admin ON public.trips;
CREATE POLICY trips_update_admin ON public.trips FOR UPDATE TO authenticated
  USING (private.is_trip_admin(id, auth.uid()))
  WITH CHECK (private.is_trip_admin(id, auth.uid()));

DROP FUNCTION IF EXISTS public.is_trip_member(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_trip_admin(uuid, uuid);
DROP FUNCTION IF EXISTS public.is_expense_member(uuid, uuid);