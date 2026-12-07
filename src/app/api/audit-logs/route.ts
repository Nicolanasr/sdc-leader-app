import { NextResponse, type NextRequest } from 'next/server'
import { createClient as createServerSupabase } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { collectUserRoles, hasPermission } from '@/config/permissions'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const clientSupabase = await createServerSupabase()
    const {
      data: { user },
    } = await clientSupabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const callerRoles = collectUserRoles(
      user.app_metadata?.role || 'scout_member',
      user.app_metadata?.roles,
      user.app_metadata?.role_scopes
    )
    const callerGroupId = user.app_metadata?.group_id
    const isConfigurator = callerRoles.includes('configurator')

    if (!hasPermission(callerRoles, 'auditLogs')) {
      return NextResponse.json({ error: 'Forbidden. Audit log access restricted.' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const tableName = searchParams.get('table')
    const action = searchParams.get('action')
    const recordId = searchParams.get('record_id')
    const limit = Math.min(parseInt(searchParams.get('limit') || '150', 10) || 150, 300)

    const adminSupabase = createAdminClient()

    let query = adminSupabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (!isConfigurator && callerGroupId) {
      query = query.or(`group_id.eq.${callerGroupId},group_id.is.null`)
    }

    if (tableName) {
      query = query.eq('table_name', tableName)
    }

    if (action) {
      query = query.eq('action', action.toUpperCase())
    }

    if (recordId) {
      query = query.eq('record_id', recordId)
    }

    const { data: logs, error } = await query

    if (error) {
      if (error.message?.includes('relation "public.audit_logs" does not exist') || error.message?.includes('schema cache')) {
        return NextResponse.json({ logs: [], pendingMigration: true })
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const actorIds = Array.from(
      new Set((logs || []).map((l) => l.performed_by).filter(Boolean) as string[])
    )

    const profileMap = new Map<string, string>()
    if (actorIds.length > 0) {
      const { data: profiles } = await adminSupabase
        .from('profiles')
        .select('id, full_name')
        .in('id', actorIds)
      for (const p of profiles || []) {
        if (p.full_name) profileMap.set(p.id, p.full_name)
      }
    }

    const enriched = (logs || []).map((log) => ({
      ...log,
      performed_by_name: log.performed_by ? profileMap.get(log.performed_by) || null : null,
    }))

    return NextResponse.json({ logs: enriched })
  } catch (err: unknown) {
    console.error('Audit logs API error:', err)
    const message = err instanceof Error ? err.message : 'Server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
