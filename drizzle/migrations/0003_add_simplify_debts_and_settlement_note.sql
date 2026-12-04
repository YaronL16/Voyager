ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS simplify_debts boolean NOT NULL DEFAULT true;
ALTER TABLE public.settlements ADD COLUMN IF NOT EXISTS note text;