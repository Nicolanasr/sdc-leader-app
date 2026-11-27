-- Support selecting multiple units/troops on unit-scoped events
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS target_troop_ids UUID[] DEFAULT '{}'::uuid[];
