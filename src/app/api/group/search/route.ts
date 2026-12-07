import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { matchesLebaneseSearch } from '@/utils/arabicSearch'
import { collectUserRoles, hasPermission } from '@/config/permissions'

export interface GlobalSearchResult {
  id: string
  type: 'member' | 'event' | 'library' | 'pantry' | 'equipment'
  title: string
  subtitle: string
  href: string
}

const MAX_PER_CATEGORY = 6

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get('q') || '').trim()
    if (q.length < 2) {
      return NextResponse.json({ results: [] })
    }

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
      return NextResponse.json({ results: [] })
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

    const [membersRes, eventsRes, libraryRes, pantryRes, inventoryRes] = await Promise.all([
      canMembers
        ? adminDb
            .from('members')
            .select('id, first_name, last_name, current_rank, patrol_role')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .eq('is_active', true)
            .limit(300)
        : Promise.resolve({ data: [] }),
      adminDb
        .from('events')
        .select('id, title, event_type, location, start_time')
        .eq('group_id', groupId)
        .eq('is_deleted', false)
        .order('start_time', { ascending: false })
        .limit(150),
      adminDb
        .from('group_archive_items')
        .select('id, title, description, category, file_name, extracted_text')
        .eq('group_id', groupId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(200),
      canPantry
        ? adminDb
            .from('group_pantry_items')
            .select('id, name, category, quantity_available, unit, notes')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .limit(250)
        : Promise.resolve({ data: [] }),
      canInventory
        ? adminDb
            .from('quartermaster_inventory')
            .select('id, name, category, location_stored, quantity_total')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .limit(250)
        : Promise.resolve({ data: [] }),
    ])

    const results: GlobalSearchResult[] = []

    const memberHits = (membersRes.data || [])
      .filter((m) =>
        matchesLebaneseSearch(
          `${m.first_name || ''} ${m.last_name || ''} ${m.current_rank || ''} ${m.patrol_role || ''}`,
          q
        )
      )
      .slice(0, MAX_PER_CATEGORY)
      .map((m) => ({
        id: `member-${m.id}`,
        type: 'member' as const,
        title: `${m.first_name || ''} ${m.last_name || ''}`.trim(),
        subtitle: [m.current_rank, m.patrol_role].filter(Boolean).join(' • ') || 'Scout Member',
        href: '/group/dashboard/members',
      }))

    const eventHits = (eventsRes.data || [])
      .filter((e) =>
        matchesLebaneseSearch(`${e.title || ''} ${e.event_type || ''} ${e.location || ''}`, q)
      )
      .slice(0, MAX_PER_CATEGORY)
      .map((e) => ({
        id: `event-${e.id}`,
        type: 'event' as const,
        title: e.title,
        subtitle: [
          e.start_time ? new Date(e.start_time).toLocaleDateString() : '',
          e.location || e.event_type?.replace(/_/g, ' '),
        ]
          .filter(Boolean)
          .join(' • '),
        href: `/group/dashboard/events/${e.id}`,
      }))

    const libraryHits = (libraryRes.data || [])
      .filter((doc) =>
        matchesLebaneseSearch(
          `${doc.title || ''} ${doc.description || ''} ${doc.file_name || ''} ${doc.category || ''} ${(doc.extracted_text || '').slice(0, 4000)}`,
          q
        )
      )
      .slice(0, MAX_PER_CATEGORY)
      .map((doc) => ({
        id: `library-${doc.id}`,
        type: 'library' as const,
        title: doc.title || doc.file_name || 'Archive Document',
        subtitle: doc.category?.replace(/_/g, ' ') || 'Library Archive',
        href: '/group/dashboard/library',
      }))

    const pantryHits = (pantryRes.data || [])
      .filter((p) =>
        matchesLebaneseSearch(`${p.name || ''} ${p.category || ''} ${p.notes || ''}`, q)
      )
      .slice(0, MAX_PER_CATEGORY)
      .map((p) => ({
        id: `pantry-${p.id}`,
        type: 'pantry' as const,
        title: p.name,
        subtitle: `${p.quantity_available ?? 0} ${p.unit || ''}`.trim(),
        href: '/group/dashboard/pantry',
      }))

    const equipmentHits = (inventoryRes.data || [])
      .filter((eq) =>
        matchesLebaneseSearch(`${eq.name || ''} ${eq.category || ''} ${eq.location_stored || ''}`, q)
      )
      .slice(0, MAX_PER_CATEGORY)
      .map((eq) => ({
        id: `equipment-${eq.id}`,
        type: 'equipment' as const,
        title: eq.name,
        subtitle: [eq.category?.replace(/_/g, ' '), eq.location_stored].filter(Boolean).join(' • '),
        href: '/group/dashboard/inventory',
      }))

    results.push(...eventHits, ...memberHits, ...libraryHits, ...pantryHits, ...equipmentHits)

    return NextResponse.json({ results })
  } catch (err) {
    console.error('[Global Search Error]', err)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
