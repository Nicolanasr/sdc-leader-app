import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { redirect } from 'next/navigation'
import LeadsManagement from './LeadsManagement'

export const metadata = {
  title: 'Join & Recruitment Leads • Scouts des Cèdres',
  description: 'Fast mobile registration and follow-up for prospective scouts and parents.',
}

export default async function LeadsPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const role = user?.app_metadata?.role || 'scout_member'
  const roles: string[] = Array.from(
    new Set(
      [
        role,
        ...(user?.app_metadata?.roles || []),
        ...(user?.app_metadata?.role_scopes || []),
      ].filter(Boolean)
    )
  )
  const groupId = user?.app_metadata?.group_id

  if (!user || !groupId) {
    redirect('/login?message=Unauthorized. Leader access only.')
  }

  const allowedRoles = [
    'chef_groupe',
    'assistant_chef_groupe',
    'amin_serr_group',
    'mas2oul_intime2',
    'configurator',
  ]
  if (!roles.some((r) => allowedRoles.includes(r))) {
    redirect('/group/dashboard?message=Access to Join Leads is restricted.')
  }

  const adminDb = createAdminClient()

  const [groupRes, profileRes, troopsRes, eventsRes] = await Promise.all([
    supabase.from('groups').select('name').eq('id', groupId).single(),
    supabase.from('profiles').select('full_name').eq('id', user.id).single(),
    adminDb
      .from('troops')
      .select('id, name')
      .eq('group_id', groupId)
      .eq('is_deleted', false)
      .order('name', { ascending: true }),
    adminDb
      .from('events')
      .select('id, title, start_time')
      .eq('group_id', groupId)
      .eq('is_deleted', false)
      .order('start_time', { ascending: false })
      .limit(100),
  ])

  return (
    <LeadsManagement
      groupId={groupId}
      groupName={groupRes.data?.name || 'My Group'}
      currentRole={role}
      roles={roles}
      userName={profileRes.data?.full_name || user.email || 'Leader'}
      userId={user.id}
      troops={troopsRes.data || []}
      events={eventsRes.data || []}
    />
  )
}
