-- Dynamic Event Duties / Mahemm (Kawkabe Flags, Khedmet Eddes, Chorale, etc.)
CREATE TABLE IF NOT EXISTS public.event_duty_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  group_name TEXT NOT NULL,
  item_name TEXT NOT NULL,
  member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_duty_assignments_event
  ON public.event_duty_assignments (event_id, group_name, sort_order);

ALTER TABLE public.event_duty_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can select event duties"
  ON public.event_duty_assignments FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can manage event duties"
  ON public.event_duty_assignments FOR ALL USING (auth.uid() IS NOT NULL);
