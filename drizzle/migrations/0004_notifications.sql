CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  actor_id uuid,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '/expenses',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);

GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY notifications_select_own ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_delete_own ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.notify_trip_users(_trip_id uuid, _user_ids uuid[], _type text, _title text, _body text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF NOT (private.is_trip_member(_trip_id, auth.uid()) OR private.is_platform_admin(auth.uid())) THEN
    RAISE EXCEPTION 'Not a member of this voyage';
  END IF;
  IF _type NOT IN ('expense_created','expense_updated','expense_deleted') THEN
    RAISE EXCEPTION 'Invalid notification type';
  END IF;
  INSERT INTO public.notifications (user_id, trip_id, actor_id, type, title, body)
  SELECT DISTINCT tm.user_id, _trip_id, auth.uid(), _type, left(_title, 200), left(_body, 500)
  FROM public.trip_members tm
  WHERE tm.trip_id = _trip_id
    AND tm.user_id IS NOT NULL
    AND tm.user_id <> auth.uid()
    AND tm.user_id = ANY(_user_ids);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_trip_users(uuid, uuid[], text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.notify_trip_users(uuid, uuid[], text, text, text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;