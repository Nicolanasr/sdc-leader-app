import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import {
  analyzeBufferWithGemini,
  resolveLibraryMediaType,
  uploadBufferToLibraryDrive,
} from '@/utils/library/archiveHelpers'

export async function POST(req: NextRequest) {
  try {
    const adminDb = createAdminClient()

    // Auth: either Bearer/x-share-token matching LIBRARY_QUICK_SHARE_TOKEN, or authenticated leader session
    const envToken = process.env.LIBRARY_QUICK_SHARE_TOKEN?.trim()
    const headerToken =
      req.headers.get('x-share-token')?.trim() ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()

    let groupId = req.nextUrl.searchParams.get('groupId')?.trim() || ''
    let userId: string | null = null

    if (envToken && headerToken && headerToken === envToken) {
      if (!groupId) {
        const { data: firstGroup } = await adminDb
          .from('groups')
          .select('id')
          .ilike('name', '%Saint Jean Marc%')
          .limit(1)
          .maybeSingle()
        groupId = firstGroup?.id || ''
      }
    } else {
      const supabase = await createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized. Provide valid x-share-token or sign in.' }, { status: 401 })
      }
      const roles = Array.from(
        new Set([user.app_metadata?.role, ...(user.app_metadata?.roles || []), ...(user.app_metadata?.role_scopes || [])].filter(Boolean))
      )
      if (!roles.some((r) => ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator'].includes(r))) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      groupId = user.app_metadata?.group_id || groupId
      userId = user.id
    }

    if (!groupId) {
      return NextResponse.json({ error: 'Group ID could not be resolved.' }, { status: 400 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file || file.size === 0) {
      return NextResponse.json({ error: 'Missing file in form data.' }, { status: 400 })
    }

    const { data: groupRow } = await adminDb.from('groups').select('name').eq('id', groupId).single()
    const groupName = groupRow?.name || 'Saint Jean Marc'

    // Load existing folders & tags so Gemini reuses them
    const { data: existingRows } = await adminDb
      .from('group_archive_items')
      .select('folder_name, tags')
      .eq('group_id', groupId)
      .eq('is_deleted', false)

    const existingFolders = Array.from(
      new Set((existingRows || []).map((r: any) => r.folder_name?.trim()).filter(Boolean))
    ) as string[]
    const existingTags = Array.from(
      new Set((existingRows || []).flatMap((r: any) => r.tags || []).filter(Boolean))
    ) as string[]

    const buffer = Buffer.from(await file.arrayBuffer())
    const mimeType = file.type || 'application/octet-stream'
    const mediaType = resolveLibraryMediaType(mimeType, file.name)

    let meta = {
      title: file.name.replace(/\.[^.]+$/, '').trim() || 'Shared Document',
      category: 'admin_archives',
      folder_name: existingFolders[0] || ('تعاميم ادارية' as string | null),
      document_year: new Date().getFullYear(),
      tags: [String(new Date().getFullYear())] as string[],
      description: null as string | null,
      searchable_text: null as string | null,
    }

    // Analyze content with Gemini when file <= 20 MB and GEMINI_API_KEY is available
    if (file.size <= 20 * 1024 * 1024 && process.env.GEMINI_API_KEY) {
      try {
        meta = await analyzeBufferWithGemini({
          buffer,
          mimeType,
          fileName: file.name,
          existingFolders,
          existingTags,
        })
      } catch (err) {
        console.warn('[QuickShare] Gemini analysis fallback to filename:', err)
      }
    }

    const { driveFileId, fileUrl } = await uploadBufferToLibraryDrive({
      buffer,
      fileName: file.name,
      mimeType,
      groupName,
      category: meta.category,
      folderName: meta.folder_name,
    })

    const insertPayload = {
      group_id: groupId,
      title: meta.title,
      description: meta.description,
      category: meta.category,
      branch_scope: 'all',
      media_type: mediaType,
      file_url: fileUrl,
      drive_file_id: driveFileId,
      tags: meta.tags,
      document_year: meta.document_year,
      folder_name: meta.folder_name,
      file_size_bytes: file.size,
      mime_type: mimeType,
      uploaded_by: userId,
    }

    let { data: inserted, error: dbError } = await adminDb
      .from('group_archive_items')
      .insert({ ...insertPayload, searchable_text: meta.searchable_text })
      .select('id, title, folder_name, document_year, category, file_url')
      .single()

    if (dbError && dbError.message?.includes('searchable_text')) {
      const retry = await adminDb
        .from('group_archive_items')
        .insert(insertPayload)
        .select('id, title, folder_name, document_year, category, file_url')
        .single()
      inserted = retry.data
      dbError = retry.error
    }

    if (dbError || !inserted) {
      return NextResponse.json({ error: dbError?.message || 'Insert failed' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      message: `Archived "${inserted.title}" in ${inserted.folder_name || inserted.category}`,
      item: inserted,
    })
  } catch (err: any) {
    console.error('[QuickShare Error]:', err)
    return NextResponse.json({ error: err?.message || 'Quick share failed.' }, { status: 500 })
  }
}
