import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { google } from 'googleapis'
import { Readable } from 'stream'
import { extractSearchableTextBestEffort } from '@/utils/library/archiveHelpers'

async function getOrCreateSubfolder(drive: any, parentId: string, folderName: string): Promise<string> {
  const sanitized = folderName.replace(/['\\]/g, '').trim()
  const query = `'${parentId}' in parents and name = '${sanitized}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  try {
    const res = await drive.files.list({
      q: query,
      fields: 'files(id, name)',
    })
    if (res.data.files && res.data.files.length > 0 && res.data.files[0].id) {
      return res.data.files[0].id
    }

    const createRes = await drive.files.create({
      requestBody: {
        name: sanitized,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentId],
      },
      fields: 'id',
    })
    return createRes.data.id || parentId
  } catch (err) {
    console.warn(`[GoogleDrive Library] Subfolder creation notice for "${sanitized}":`, err)
    return parentId
  }
}

const CATEGORY_NAMES: Record<string, string> = {
  books_manuals: 'Scout Books & Handbooks',
  training_materials: 'Training & Technical Sheets',
  songs_chansonnier: 'Songbook & Chants',
  ceremonials_prayers: 'Ceremonials & Prayers',
  brand_assets: 'Brand Assets & Insignia',
  maps_blueprints: 'Camp Blueprints & Maps',
  safety_protocols: 'Safety & Medical Protocols',
  admin_archives: 'Administrative Archives',
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 })
    }

    const currentRole = user.app_metadata?.role
    const groupId = user.app_metadata?.group_id

    const allowedRoles = ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator']
    if (!allowedRoles.includes(currentRole)) {
      return NextResponse.json(
        { error: 'Forbidden. Upload access is restricted to Group Leaders and Secretary.' },
        { status: 403 }
      )
    }

    const formData = await req.formData()
    const title = (formData.get('title') as string)?.trim()
    const description = (formData.get('description') as string)?.trim() || null
    const category = (formData.get('category') as string)?.trim() || 'books_manuals'
    const branchScope = (formData.get('branchScope') as string)?.trim() || 'all'
    const authorComposer = (formData.get('authorComposer') as string)?.trim() || null
    const lyricsText = (formData.get('lyricsText') as string)?.trim() || null
    const chordsText = (formData.get('chordsText') as string)?.trim() || null
    const youtubeUrl = (formData.get('youtubeUrl') as string)?.trim() || null
    const rawTags = (formData.get('tags') as string)?.trim() || ''
    const tags = rawTags ? rawTags.split(',').map((t) => t.trim()).filter(Boolean) : []
    const rawYear = (formData.get('documentYear') as string)?.trim() || ''
    const parsedYear = /^\d{4}$/.test(rawYear) ? parseInt(rawYear, 10) : null
    const folderName = (formData.get('folderName') as string)?.trim() || null
    let searchableText = (formData.get('searchableText') as string)?.trim() || null
    const groupName = (formData.get('groupName') as string)?.trim() || 'Scout Group'
    const file = formData.get('file') as File | null

    if (!title) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 })
    }

    let mediaType = 'pdf'
    let fileUrl: string | null = null
    let driveFileId: string | null = null
    let fileSizeBytes: number | null = null
    let mimeType: string | null = null

    // Determine media type
    if (youtubeUrl) {
      mediaType = 'youtube'
    } else if (file) {
      const ft = file.type?.toLowerCase() || ''
      const fn = file.name?.toLowerCase() || ''

      if (ft.includes('audio') || fn.endsWith('.mp3') || fn.endsWith('.m4a') || fn.endsWith('.wav')) {
        mediaType = 'audio'
      } else if (ft.includes('video') || fn.endsWith('.mp4') || fn.endsWith('.mov') || fn.endsWith('.webm')) {
        mediaType = 'doc'
      } else if (ft.includes('image') || fn.endsWith('.png') || fn.endsWith('.jpg') || fn.endsWith('.jpeg') || fn.endsWith('.svg')) {
        mediaType = 'image'
      } else if (ft.includes('word') || ft.startsWith('text/') || fn.endsWith('.doc') || fn.endsWith('.docx') || fn.endsWith('.txt') || fn.endsWith('.srt')) {
        mediaType = 'doc'
      } else {
        mediaType = 'pdf'
      }

      fileSizeBytes = file.size
      mimeType = file.type || 'application/octet-stream'

      // Upload file to Google Drive
      const clientId = process.env.GDRIVE_CLIENT_ID
      const clientSecret = process.env.GDRIVE_CLIENT_SECRET
      const refreshToken = process.env.GDRIVE_REFRESH_TOKEN
      const rootFolderId = process.env.GDRIVE_FOLDER_ID || '1ZDlCSNCqNsszLEl4KEYTkDs8maM0s93R'

      if (!clientId || !clientSecret || !refreshToken) {
        return NextResponse.json(
          { error: 'Google Drive credentials are not configured.' },
          { status: 500 }
        )
      }

      const auth = new google.auth.OAuth2(clientId, clientSecret)
      auth.setCredentials({ refresh_token: refreshToken })
      const drive = google.drive({ version: 'v3', auth })

      // Folder nesting: Root -> Group Name -> Scout Library -> Category Name
      const groupFolderId = await getOrCreateSubfolder(drive, rootFolderId, groupName)
      const libraryFolderId = await getOrCreateSubfolder(drive, groupFolderId, 'Scout Library & Archive')
      const categoryFolderName = CATEGORY_NAMES[category] || 'General Resources'
      const categoryFolderId = await getOrCreateSubfolder(drive, libraryFolderId, categoryFolderName)
      const targetFolderId = folderName
        ? await getOrCreateSubfolder(drive, categoryFolderId, folderName)
        : categoryFolderId

      // Convert File stream to buffer for Google Drive
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      if (!searchableText) {
        searchableText = await extractSearchableTextBestEffort({
          buffer,
          mimeType,
          fileName: file.name,
        }).catch(() => null)
      }
      const stream = new Readable()
      stream.push(buffer)
      stream.push(null)

      const response = await drive.files.create({
        requestBody: {
          name: file.name,
          parents: [targetFolderId],
        },
        media: {
          mimeType: mimeType,
          body: stream,
        },
        fields: 'id, name, webViewLink, webContentLink',
      })

      driveFileId = response.data.id || null
      fileUrl = response.data.webViewLink || response.data.webContentLink || null

      if (driveFileId) {
        try {
          await drive.permissions.create({
            fileId: driveFileId,
            requestBody: {
              role: 'reader',
              type: 'anyone',
            },
          })
        } catch (permErr: any) {
          console.warn('[GoogleDrive Library] Permission set warning:', permErr?.message)
        }
      }
    } else if (lyricsText || chordsText) {
      mediaType = 'doc'
    }

    // Insert record into Supabase
    const adminDb = createAdminClient()
    let { data: itemData, error: dbError } = await adminDb
      .from('group_archive_items')
      .insert({
        group_id: groupId,
        title,
        description,
        category,
        branch_scope: branchScope,
        media_type: mediaType,
        file_url: fileUrl,
        drive_file_id: driveFileId,
        youtube_url: youtubeUrl,
        lyrics_text: lyricsText,
        chords_text: chordsText,
        author_composer: authorComposer,
        tags,
        document_year: parsedYear,
        folder_name: folderName,
        ...(searchableText ? { searchable_text: searchableText } : {}),
        file_size_bytes: fileSizeBytes,
        mime_type: mimeType,
        uploaded_by: user.id,
      })
      .select()
      .single()

    if (dbError && dbError.message?.includes('branch_scope_check')) {
      // Graceful fallback: insert with 'all' and add troop to tags
      const safeTags = Array.from(new Set([...tags, branchScope]))
      const retry = await adminDb
        .from('group_archive_items')
        .insert({
          group_id: groupId,
          title,
          description,
          category,
          branch_scope: 'all',
          media_type: mediaType,
          file_url: fileUrl,
          drive_file_id: driveFileId,
          youtube_url: youtubeUrl,
          lyrics_text: lyricsText,
          chords_text: chordsText,
          author_composer: authorComposer,
          tags: safeTags,
          file_size_bytes: fileSizeBytes,
          mime_type: mimeType,
          uploaded_by: user.id,
        })
        .select()
        .single()

      if (!retry.error) {
        itemData = retry.data
        dbError = null
      }
    }

    if (dbError) {
      console.error('[Library Upload] Supabase DB Insert Error:', dbError)
      return NextResponse.json({ error: dbError.message || 'Failed to save item metadata.' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      item: itemData,
    })
  } catch (err: any) {
    console.error('[Library Upload API] Exception:', err)
    return NextResponse.json(
      { error: err.message || 'Internal server error while uploading library item.' },
      { status: 500 }
    )
  }
}
