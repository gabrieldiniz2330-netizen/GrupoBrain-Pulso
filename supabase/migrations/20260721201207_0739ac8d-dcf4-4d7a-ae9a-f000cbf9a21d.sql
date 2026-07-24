ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'pix' CHECK (payment_method IN ('cartao','pix','boleto'));