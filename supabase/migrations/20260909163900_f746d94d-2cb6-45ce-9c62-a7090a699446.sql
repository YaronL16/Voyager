REVOKE ALL ON FUNCTION public.is_trip_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_trip_admin(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_expense_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_expense(uuid, uuid, text, text, timestamptz, numeric, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_trip_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_trip_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_expense_member(uuid, uuid) TO authenticated;