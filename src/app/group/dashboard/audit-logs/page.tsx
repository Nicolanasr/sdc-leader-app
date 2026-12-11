import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { collectUserRoles, hasPermission } from '@/config/permissions'
import DashboardShell from '../DashboardShell'
import AuditLogsClient from './AuditLogsClient'

export const metadata = {
  title: 'Activity & Audit Log • Scouts des Cèdres',
  description: 'Track every change across all group modules, tables, and records.',
}

export default async function AuditLogsPage() {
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

  if (!hasPermission(roles, 'auditLogs')) {
    redirect('/group/dashboard?message=Access to Activity & Audit Log is restricted.')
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
      <AuditLogsClient />
    </DashboardShell>
  )
}
