import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { redirect } from 'next/navigation'
import LibraryManagement from './LibraryManagement'
import { collectUserRoles, hasPermission } from '@/config/permissions'

export default async function LibraryPage() {
  const supabase = await createClient()

  // 1. Authenticate user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const role = user?.app_metadata?.role || 'scout_member'
  const roles = collectUserRoles(role, user?.app_metadata?.roles, user?.app_metadata?.role_scopes)
  const groupId = user?.app_metadata?.group_id

  if (!user || !groupId) {
    redirect('/login?message=Unauthorized. Leader access only.')
  }

  // 2. Fetch Group details
  const { data: groupData } = await supabase
    .from('groups')
    .select('name')
    .eq('id', groupId)
    .single()

  const groupName = groupData?.name || 'My Group'

  // 3. Fetch User profile
  const { data: userProfile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const userName = userProfile?.full_name || user.email || 'Leader'

  const adminDb = createAdminClient()

  // 4. Fetch actual Troops in Group from troops table
  const { data: troopsData, error: troopsErr } = await adminDb
    .from('troops')
    .select(`
      id,
      name,
      section_type_id,
      section_types:section_type_id (name)
    `)
    .eq('group_id', groupId)
    .eq('is_deleted', false)
    .order('name', { ascending: true })

  if (troopsErr) {
    console.error('[LibraryPage] Error fetching troops:', troopsErr)
  }

  const troopsList = (troopsData || []).map((t: any) => ({
    id: t.id,
    name: t.name,
    sectionName: t.section_types?.name || '',
  }))

  // 5. Permissions: Tiered access
  const canManage = hasPermission(roles, 'manageLibrary')

  // 6. Fetch all archive items for this group
  const { data: rawArchiveItems, error } = await adminDb
    .from('group_archive_items')
    .select('*, profiles:uploaded_by(full_name)')
    .eq('group_id', groupId)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })

  const archiveItems = (rawArchiveItems || []).filter(
    (item) => !Array.isArray(item.tags) || !item.tags.includes('petition_sig')
  )

  if (error) {
    console.error('[LibraryPage] Error fetching archive items:', error)
  }

  // 7. Fetch all event media & documents for this group (via events -> event_documents)
  const { data: eventsWithDocs, error: eventDocsErr } = await adminDb
    .from('events')
    .select(`
      id,
      title,
      event_type,
      start_time,
      group_id,
      troop_id,
      event_documents (*)
    `)
    .eq('group_id', groupId)
    .eq('is_deleted', false)
    .order('start_time', { ascending: false })

  if (eventDocsErr) {
    console.error('[LibraryPage] Error fetching event documents:', eventDocsErr)
  }

  const uploaderIds = Array.from(
    new Set(
      (eventsWithDocs || []).flatMap((ev: any) =>
        (ev.event_documents || []).map((d: any) => d.uploaded_by).filter(Boolean)
      )
    )
  )

  let uploaderMap: Record<string, string> = {}
  if (uploaderIds.length > 0) {
    const { data: profs } = await adminDb
      .from('profiles')
      .select('id, full_name')
      .in('id', uploaderIds)
    for (const p of profs || []) {
      uploaderMap[p.id] = p.full_name || 'Leader'
    }
  }

  const eventMediaList = (eventsWithDocs || []).flatMap((ev: any) =>
    (ev.event_documents || []).map((doc: any) => ({
      id: doc.id,
      title: doc.title,
      file_url: doc.file_url,
      created_at: doc.created_at,
      uploaded_by: doc.uploaded_by,
      profiles: doc.uploaded_by ? { full_name: uploaderMap[doc.uploaded_by] || 'Leader' } : null,
      events: {
        id: ev.id,
        title: ev.title,
        event_type: ev.event_type,
        start_date: ev.start_time,
        target_troop_ids: ev.troop_id ? [ev.troop_id] : [],
      },
    }))
  )

  return (
    <LibraryManagement
      groupId={groupId}
      groupName={groupName}
      currentRole={role}
      roles={roles}
      userName={userName}
      userId={user.id}
      canManage={canManage}
      troops={troopsList}
      initialItems={archiveItems || []}
      initialEventMedia={eventMediaList}
    />
  )
}
