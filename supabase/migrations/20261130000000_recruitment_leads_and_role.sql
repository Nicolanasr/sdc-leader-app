-- 1. Extend check_permission_scope constraint to include mas2oul_intime2 (Recruitment / Join Leads)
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
    'mas2oul_mounet',
    'amin_mounet_group',
    'mas2oul_toswir',
    'mas2oul_nachatet',
    'mas2oul_intime2',
    'ka2ed_idare',
    'ka2ed_fer2a',
    'mouse3ed_ka2ed_fer2a',
    'scout_member'
  ));

-- 2. Seed mas2oul_intime2 role
INSERT INTO public.roles (name, permission_scope)
VALUES ('mas2oul_intime2', 'mas2oul_intime2')
ON CONFLICT (name) DO NOTHING;

-- 3. Create recruitment_leads table for fast mobile intake of prospective scouts & parents
CREATE TABLE IF NOT EXISTS public.recruitment_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    lead_type TEXT NOT NULL DEFAULT 'parent' CHECK (lead_type IN ('parent', 'scout')),
    parent_name TEXT,
    scout_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    gender TEXT CHECK (gender IN ('male', 'female')),
    age_or_year TEXT,
    suggested_troop_id UUID REFERENCES public.troops(id) ON DELETE SET NULL,
    event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'joined', 'archived')),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure event_id exists if table was created prior to adding event_id
ALTER TABLE public.recruitment_leads
  ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES public.events(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';

CREATE INDEX IF NOT EXISTS idx_recruitment_leads_group_status
  ON public.recruitment_leads(group_id, status, created_at DESC);

ALTER TABLE public.recruitment_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Group recruitment roles can view leads" ON public.recruitment_leads;
CREATE POLICY "Group recruitment roles can view leads"
ON public.recruitment_leads FOR SELECT
TO authenticated
USING (
    group_id = get_auth_group_id()
    AND (
        has_auth_role_scope('chef_groupe')
        OR has_auth_role_scope('assistant_chef_groupe')
        OR has_auth_role_scope('amin_serr_group')
        OR has_auth_role_scope('mas2oul_intime2')
        OR has_auth_role_scope('configurator')
    )
);

DROP POLICY IF EXISTS "Group recruitment roles can insert leads" ON public.recruitment_leads;
CREATE POLICY "Group recruitment roles can insert leads"
ON public.recruitment_leads FOR INSERT
TO authenticated
WITH CHECK (
    group_id = get_auth_group_id()
    AND (
        has_auth_role_scope('chef_groupe')
        OR has_auth_role_scope('assistant_chef_groupe')
        OR has_auth_role_scope('amin_serr_group')
        OR has_auth_role_scope('mas2oul_intime2')
        OR has_auth_role_scope('configurator')
    )
);

DROP POLICY IF EXISTS "Group recruitment roles can update leads" ON public.recruitment_leads;
CREATE POLICY "Group recruitment roles can update leads"
ON public.recruitment_leads FOR UPDATE
TO authenticated
USING (
    group_id = get_auth_group_id()
    AND (
        has_auth_role_scope('chef_groupe')
        OR has_auth_role_scope('assistant_chef_groupe')
        OR has_auth_role_scope('amin_serr_group')
        OR has_auth_role_scope('mas2oul_intime2')
        OR has_auth_role_scope('configurator')
    )
)
WITH CHECK (
    group_id = get_auth_group_id()
    AND (
        has_auth_role_scope('chef_groupe')
        OR has_auth_role_scope('assistant_chef_groupe')
        OR has_auth_role_scope('amin_serr_group')
        OR has_auth_role_scope('mas2oul_intime2')
        OR has_auth_role_scope('configurator')
    )
);

DROP POLICY IF EXISTS "Group recruitment roles can delete leads" ON public.recruitment_leads;
CREATE POLICY "Group recruitment roles can delete leads"
ON public.recruitment_leads FOR DELETE
TO authenticated
USING (
    group_id = get_auth_group_id()
    AND (
        has_auth_role_scope('chef_groupe')
        OR has_auth_role_scope('assistant_chef_groupe')
        OR has_auth_role_scope('amin_serr_group')
        OR has_auth_role_scope('mas2oul_intime2')
        OR has_auth_role_scope('configurator')
    )
);
