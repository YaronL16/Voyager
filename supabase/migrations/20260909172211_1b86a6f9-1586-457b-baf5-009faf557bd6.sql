-- 1. role enum + roles table
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('superadmin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.user_roles (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_roles_select_own" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- 2. helpers (private schema: not reachable through the Data API)
CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION private.is_platform_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'superadmin'
  );
$$;

REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_platform_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_platform_admin(uuid) TO authenticated;

-- 3. seed the superadmin(s)
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'superadmin'::public.app_role
FROM auth.users u
WHERE lower(u.email) IN ('lavyaron@gmail.com', 'lavyaron@cs.colman.ac.il')
ON CONFLICT (user_id, role) DO NOTHING;

-- 4. policies: add platform-admin bypass
DROP POLICY IF EXISTS trips_select_members ON public.trips;
CREATE POLICY trips_select_members ON public.trips
  FOR SELECT TO authenticated
  USING (private.is_trip_member(id, auth.uid()) OR created_by = auth.uid() OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS trips_update_admin ON public.trips;
CREATE POLICY trips_update_admin ON public.trips
  FOR UPDATE TO authenticated
  USING (private.is_trip_admin(id, auth.uid()) OR private.is_platform_admin(auth.uid()))
  WITH CHECK (private.is_trip_admin(id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS trips_delete_admin ON public.trips;
CREATE POLICY trips_delete_admin ON public.trips
  FOR DELETE TO authenticated
  USING (private.is_trip_admin(id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS members_select ON public.trip_members;
CREATE POLICY members_select ON public.trip_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS members_insert_admin ON public.trip_members;
CREATE POLICY members_insert_admin ON public.trip_members
  FOR INSERT TO authenticated
  WITH CHECK (private.is_trip_admin(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS members_update ON public.trip_members;
CREATE POLICY members_update ON public.trip_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR private.is_trip_admin(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()))
  WITH CHECK (user_id = auth.uid() OR private.is_trip_admin(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS members_delete_admin ON public.trip_members;
CREATE POLICY members_delete_admin ON public.trip_members
  FOR DELETE TO authenticated
  USING (private.is_trip_admin(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS expenses_all_members ON public.expenses;
CREATE POLICY expenses_all_members ON public.expenses
  FOR ALL TO authenticated
  USING (private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()))
  WITH CHECK (private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS splits_all_members ON public.expense_splits;
CREATE POLICY splits_all_members ON public.expense_splits
  FOR ALL TO authenticated
  USING (private.is_expense_member(expense_id, auth.uid()) OR private.is_platform_admin(auth.uid()))
  WITH CHECK (private.is_expense_member(expense_id, auth.uid()) OR private.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS settlements_all_members ON public.settlements;
CREATE POLICY settlements_all_members ON public.settlements
  FOR ALL TO authenticated
  USING (private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()))
  WITH CHECK (private.is_trip_member(trip_id, auth.uid()) OR private.is_platform_admin(auth.uid()));