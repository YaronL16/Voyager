ALTER TABLE public.cash_withdrawals
  ADD COLUMN IF NOT EXISTS charged_currency TEXT;

COMMENT ON COLUMN public.cash_withdrawals.charged_currency IS 'Currency of charged_amount; NULL means the trip base currency.';