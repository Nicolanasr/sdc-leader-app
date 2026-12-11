import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { collectUserRoles, hasPermission } from '@/config/permissions'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const adminDb = createAdminClient()
    const { data: profile } = await adminDb
      .from('profiles')
      .select('group_id, role')
      .eq('id', user.id)
      .maybeSingle()

    const groupId = profile?.group_id || (user.app_metadata?.group_id as string | undefined)
    if (!groupId) {
      return NextResponse.json({ error: 'No group' }, { status: 400 })
    }

    const { data: userRolesRows } = await adminDb
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)

    const currentRole = profile?.role || (user.app_metadata?.role as string) || 'scout_member'
    const extraRoles = (userRolesRows || []).map((r) => r.role)
    const allRoles = collectUserRoles(currentRole, extraRoles)

    const canMembers = hasPermission(allRoles, 'members')
    const canPantry = hasPermission(allRoles, 'pantry')
    const canInventory = hasPermission(allRoles, 'inventory')

    const [groupRes, membersRes, eventsRes, pantryRes, equipmentRes, libraryRes] = await Promise.all([
      adminDb.from('groups').select('name').eq('id', groupId).maybeSingle(),
      canMembers
        ? adminDb
            .from('members')
            .select(
              'id, first_name, last_name, current_rank, patrol_role, blood_type, medical_info, emergency_contact_name, emergency_contact_relation, emergency_contact_phone, father_phone, mother_phone'
            )
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .eq('is_active', true)
            .order('first_name', { ascending: true })
            .limit(500)
        : Promise.resolve({ data: [] }),
      adminDb
        .from('events')
        .select('id, title, event_type, location, start_time, end_time')
        .eq('group_id', groupId)
        .eq('is_deleted', false)
        .order('start_time', { ascending: false })
        .limit(150),
      canPantry
        ? adminDb
            .from('group_pantry_items')
            .select('id, name, category, quantity_available, unit, expiry_date')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .order('name', { ascending: true })
            .limit(400)
        : Promise.resolve({ data: [] }),
      canInventory
        ? adminDb
            .from('quartermaster_inventory')
            .select('id, name, category, location_stored, quantity_total, quantity_available')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .order('name', { ascending: true })
            .limit(400)
        : Promise.resolve({ data: [] }),
      adminDb
        .from('group_archive_items')
        .select('id, title, category, description, file_url, youtube_url')
        .eq('group_id', groupId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(300),
    ])

    return NextResponse.json({
      syncedAt: new Date().toISOString(),
      groupName: groupRes.data?.name || 'Scouts des Cèdres',
      members: membersRes.data || [],
      events: eventsRes.data || [],
      pantry: pantryRes.data || [],
      equipment: equipmentRes.data || [],
      library: libraryRes.data || [],
    })
  } catch (err) {
    console.error('[Offline Snapshot Error]', err)
    return NextResponse.json({ error: 'Snapshot failed' }, { status: 500 })
  }
}
