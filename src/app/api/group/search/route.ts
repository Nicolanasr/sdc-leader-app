import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { scoreLebaneseSearch } from '@/utils/arabicSearch'
import { collectUserRoles, hasPermission } from '@/config/permissions'

export interface GlobalSearchResult {
  id: string
  type: 'member' | 'event' | 'library' | 'pantry' | 'equipment'
  title: string
  subtitle: string
  href: string
}

const MAX_PER_CATEGORY = 8
const MAX_TOTAL_RESULTS = 25

function rankFields(primary: string, secondary: string, body: string, query: string): number {
  const p = scoreLebaneseSearch(primary, query)
  const s = secondary ? scoreLebaneseSearch(secondary, query) : 0
  const b = body ? scoreLebaneseSearch(body, query) : 0
  if (p === 0 && s === 0 && b === 0) {
    // Allow multi-word queries split across primary + secondary + body
    return scoreLebaneseSearch(`${primary} ${secondary} ${body}`, query)
  }
  return p * 3 + s * 1.5 + b
}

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
            .limit(400)
        : Promise.resolve({ data: [] }),
      adminDb
        .from('events')
        .select('id, title, event_type, location, start_time')
        .eq('group_id', groupId)
        .eq('is_deleted', false)
        .order('start_time', { ascending: false })
        .limit(200),
      adminDb
        .from('group_archive_items')
        .select('id, title, description, category, tags, author_composer, lyrics_text, searchable_text')
        .eq('group_id', groupId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(500),
      canPantry
        ? adminDb
            .from('group_pantry_items')
            .select('id, name, category, quantity_available, unit, notes')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .limit(350)
        : Promise.resolve({ data: [] }),
      canInventory
        ? adminDb
            .from('quartermaster_inventory')
            .select('id, name, category, location_stored, quantity_total')
            .eq('group_id', groupId)
            .eq('is_deleted', false)
            .limit(350)
        : Promise.resolve({ data: [] }),
    ])

    for (const [name, res] of [
      ['members', membersRes],
      ['events', eventsRes],
      ['library', libraryRes],
      ['pantry', pantryRes],
      ['inventory', inventoryRes],
    ] as const) {
      if ('error' in res && res.error) {
        console.error(`[Global Search:${name}]`, res.error.message)
      }
    }

    type ScoredHit = GlobalSearchResult & { score: number }

    const topScored = (hits: ScoredHit[]) =>
      hits
        .filter((h) => h.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_PER_CATEGORY)

    const memberHits: ScoredHit[] = topScored(
      (membersRes.data || []).map((m) => {
        const name = `${m.first_name || ''} ${m.last_name || ''}`.trim()
        const meta = `${m.current_rank || ''} ${m.patrol_role || ''}`.trim()
        return {
          id: `member-${m.id}`,
          type: 'member',
          title: name,
          subtitle: [m.current_rank, m.patrol_role].filter(Boolean).join(' • ') || 'Scout Member',
          href: '/group/dashboard/members',
          score: rankFields(name, meta, '', q),
        }
      })
    )

    const eventHits: ScoredHit[] = topScored(
      (eventsRes.data || []).map((e) => ({
        id: `event-${e.id}`,
        type: 'event',
        title: e.title,
        subtitle: [
          e.start_time ? new Date(e.start_time).toLocaleDateString() : '',
          e.location || e.event_type?.replace(/_/g, ' '),
        ]
          .filter(Boolean)
          .join(' • '),
        href: `/group/dashboard/events/${e.id}`,
        score: rankFields(e.title || '', `${e.event_type || ''} ${e.location || ''}`, '', q),
      }))
    )

    const libraryHits: ScoredHit[] = topScored(
      (libraryRes.data || [])
        .filter((doc) => !Array.isArray(doc.tags) || !doc.tags.includes('petition_sig'))
        .map((doc) => ({
        id: `library-${doc.id}`,
        type: 'library',
        title: doc.title || 'Archive Document',
        subtitle: doc.category?.replace(/_/g, ' ') || 'Library Archive',
        href: '/group/dashboard/library',
        score: rankFields(
          doc.title || '',
          `${doc.description || ''} ${doc.category || ''} ${doc.author_composer || ''} ${(doc.tags || []).join(' ')}`,
          `${doc.lyrics_text || ''} ${(doc.searchable_text || '').slice(0, 15000)}`,
          q
        ),
      }))
    )

    const pantryHits: ScoredHit[] = topScored(
      (pantryRes.data || []).map((p) => ({
        id: `pantry-${p.id}`,
        type: 'pantry',
        title: p.name,
        subtitle: `${p.quantity_available ?? 0} ${p.unit || ''}`.trim(),
        href: '/group/dashboard/pantry',
        score: rankFields(p.name || '', `${p.category || ''} ${p.notes || ''}`, '', q),
      }))
    )

    const equipmentHits: ScoredHit[] = topScored(
      (inventoryRes.data || []).map((eq) => ({
        id: `equipment-${eq.id}`,
        type: 'equipment',
        title: eq.name,
        subtitle: [eq.category?.replace(/_/g, ' '), eq.location_stored].filter(Boolean).join(' • '),
        href: '/group/dashboard/inventory',
        score: rankFields(eq.name || '', `${eq.category || ''} ${eq.location_stored || ''}`, '', q),
      }))
    )

    const results: GlobalSearchResult[] = [
      ...eventHits,
      ...memberHits,
      ...libraryHits,
      ...pantryHits,
      ...equipmentHits,
    ]
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_TOTAL_RESULTS)
      .map(({ score: _score, ...rest }) => rest)

    return NextResponse.json({ results })
  } catch (err) {
    console.error('[Global Search Error]', err)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
