-- Allow assigning youth members (member_id) without requiring a login profile_id,
-- and allow multiple persons per event_role.
ALTER TABLE public.event_staff
  ALTER COLUMN profile_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS member_id UUID REFERENCES public.members(id) ON DELETE CASCADE;

ALTER TABLE public.event_staff
  DROP CONSTRAINT IF EXISTS event_staff_event_id_profile_id_event_role_key;

CREATE UNIQUE INDEX IF NOT EXISTS event_staff_unique_profile_role
  ON public.event_staff (event_id, profile_id, event_role)
  WHERE profile_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS event_staff_unique_member_role
  ON public.event_staff (event_id, member_id, event_role)
  WHERE member_id IS NOT NULL;
