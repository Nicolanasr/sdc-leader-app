import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { collectUserRoles, hasPermission } from '@/config/permissions'
import DashboardShell from '../DashboardShell'
import OfficialDocsClient from './OfficialDocsClient'

export const metadata = {
  title: 'Official Letters & Circulars (أوراق رسمية) • Scouts des Cèdres',
  description: 'Create official Scouts des Cèdres A4 circulars with dynamic S-numbers, AI Arabic drafting, PDF print, and automatic archiving.',
}

export default async function OfficialDocumentsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const role = user?.app_metadata?.role || 'scout_member'
  const roles = collectUserRoles(role, user?.app_metadata?.roles, user?.app_metadata?.role_scopes)
  const groupId = user?.app_metadata?.group_id

  if (!user || !groupId) {
    redirect('/login?message=Unauthorized. Leader access only.')
  }

  if (!hasPermission(roles, 'officialDocs')) {
    redirect('/group/dashboard?message=Access to Official Letters is restricted.')
  }

  const [groupRes, profileRes] = await Promise.all([
    supabase.from('groups').select('name').eq('id', groupId).maybeSingle(),
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
  ])

  return (
    <DashboardShell
      groupName={groupRes.data?.name || 'Scouts des Cèdres'}
      currentRole={role}
      roles={roles}
      userName={profileRes.data?.full_name || user.email || 'Leader'}
    >
      <OfficialDocsClient />
    </DashboardShell>
  )
}
