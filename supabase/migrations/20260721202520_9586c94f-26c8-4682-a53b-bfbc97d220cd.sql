ALTER TABLE public.agenda_items
  ADD COLUMN IF NOT EXISTS due_at timestamptz,
  ADD COLUMN IF NOT EXISTS urgency text NOT NULL DEFAULT 'moderada';