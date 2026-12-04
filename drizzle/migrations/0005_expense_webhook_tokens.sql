CREATE TABLE public.webhook_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  token_hash text NOT NULL UNIQUE,
  token_hint text NOT NULL DEFAULT '',
  trip_id uuid REFERENCES public.trips(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX webhook_tokens_trip_id_idx ON public.webhook_tokens (trip_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.webhook_tokens TO authenticated;
GRANT ALL ON public.webhook_tokens TO service_role;
ALTER TABLE public.webhook_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY webhook_tokens_select_own ON public.webhook_tokens FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY webhook_tokens_insert_own ON public.webhook_tokens FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY webhook_tokens_update_own ON public.webhook_tokens FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY webhook_tokens_delete_own ON public.webhook_tokens FOR DELETE TO authenticated USING (user_id = (select auth.uid()));