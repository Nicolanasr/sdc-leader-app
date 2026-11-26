-- 1. Extend check_permission_scope constraint to include mas2oul_nachatet
ALTER TABLE public.roles
  DROP CONSTRAINT IF EXISTS check_permission_scope;

ALTER TABLE public.roles
  ADD CONSTRAINT check_permission_scope CHECK (permission_scope IN (
    'configurator',
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_serr_group',
    'amin_sandou2_group',
    'amin_tejhizet_group',
    'mas2oul_toswir',
    'mas2oul_nachatet',
    'mas2oul_mounet',
    'ka2ed_idare',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'scout_member'
  ));

-- 2. Register the new Mas2oul Nachatet (Activities Leader) role & responsibility
INSERT INTO public.roles (name, permission_scope)
VALUES ('mas2oul_nachatet', 'mas2oul_nachatet')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.responsibilities (id, name)
VALUES (gen_random_uuid(), 'Mas2oul Nachatet')
ON CONFLICT (name) DO NOTHING;

-- 3. Allow mas2oul_nachatet to manage all events in their group
DROP POLICY IF EXISTS "Mas2oul Nachatet can manage group events" ON public.events;
CREATE POLICY "Mas2oul Nachatet can manage group events" ON public.events
  FOR ALL USING (
    is_in_auth_group(group_id)
    AND has_auth_role_scope('mas2oul_nachatet')
  );

-- 4. Allow assigned event leaders (ka2ed_mouskhayyam / mousa3ed_ka2ed_mouskhayyam) to update/delete their assigned events
DROP POLICY IF EXISTS "Event leaders can manage assigned events" ON public.events;
CREATE POLICY "Event leaders can manage assigned events" ON public.events
  FOR ALL USING (
    is_in_auth_group(group_id)
    AND EXISTS (
      SELECT 1 FROM public.event_staff es
      WHERE es.event_id = events.id
        AND es.profile_id = auth.uid()
        AND es.event_role IN ('ka2ed_mouskhayyam', 'mousa3ed_ka2ed_mouskhayyam')
    )
  );
