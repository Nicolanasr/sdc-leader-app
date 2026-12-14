import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { collectUserRoles, hasPermission } from '@/config/permissions'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const slug = (req.nextUrl.searchParams.get('slug') || '2026-47').trim()
    const adminDb = createAdminClient()

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    let canManage = false
    if (user) {
      const roles = collectUserRoles(
        user.app_metadata?.role,
        user.app_metadata?.roles,
        user.app_metadata?.role_scopes
      )
      canManage = hasPermission(roles, 'officialDocs')
    }

    const { data, error } = await adminDb
      .from('group_archive_items')
      .select('id, title, description, file_url, author_composer, created_at')
      .contains('tags', ['petition_sig', slug])
      .eq('is_deleted', false)
      .order('created_at', { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const sorted = [...(data || [])].sort((a, b) => {
      const oa = a.author_composer && /^\d+$/.test(a.author_composer) ? Number(a.author_composer) : Number.MAX_SAFE_INTEGER
      const ob = b.author_composer && /^\d+$/.test(b.author_composer) ? Number(b.author_composer) : Number.MAX_SAFE_INTEGER
      if (oa !== ob) return oa - ob
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    })

    const signatures = sorted.map((row) => ({
      id: row.id,
      fullName: row.title,
      roleTitle: row.description || '',
      signatureUrl: row.file_url || '',
      createdAt: row.created_at,
    }))

    return NextResponse.json({ signatures, canManage })
  } catch (err) {
    console.error('[Public Petition GET]', err)
    return NextResponse.json({ error: 'Failed to load signatures' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const slug = String(body.slug || '2026-47').trim()
    const fullName = String(body.fullName || '').trim()
    const roleTitle = String(body.roleTitle || '').trim()
    const signatureUrl = String(body.signatureUrl || '').trim()

    if (!fullName) {
      return NextResponse.json({ error: 'يرجى إدخال الاسم الكامل.' }, { status: 400 })
    }
    if (!signatureUrl.startsWith('data:image/')) {
      return NextResponse.json({ error: 'يرجى رسم التوقيع أو رفع صورة التوقيع.' }, { status: 400 })
    }
    if (signatureUrl.length > 600_000) {
      return NextResponse.json({ error: 'حجم صورة التوقيع كبير جداً (الحد الأقصى 400KB).' }, { status: 400 })
    }

    const adminDb = createAdminClient()
    const { data: group } = await adminDb
      .from('groups')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (!group?.id) {
      return NextResponse.json({ error: 'Group not configured' }, { status: 500 })
    }

    const { count } = await adminDb
      .from('group_archive_items')
      .select('id', { count: 'exact', head: true })
      .contains('tags', ['petition_sig', slug])
      .eq('is_deleted', false)

    const { data, error } = await adminDb
      .from('group_archive_items')
      .insert({
        group_id: group.id,
        title: fullName,
        description: roleTitle || null,
        category: 'admin_archives',
        branch_scope: 'all',
        media_type: 'doc',
        file_url: signatureUrl,
        author_composer: String((count || 0) + 1),
        tags: ['petition_sig', slug],
        document_year: new Date().getFullYear(),
      })
      .select('id, title, description, file_url, created_at')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({
      signature: {
        id: data.id,
        fullName: data.title,
        roleTitle: data.description || '',
        signatureUrl: data.file_url || '',
        createdAt: data.created_at,
      },
    })
  } catch (err) {
    console.error('[Public Petition POST]', err)
    return NextResponse.json({ error: 'Failed to save signature' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const roles = collectUserRoles(
      user.app_metadata?.role,
      user.app_metadata?.roles,
      user.app_metadata?.role_scopes
    )
    if (!hasPermission(roles, 'officialDocs')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const adminDb = createAdminClient()
    const { error } = await adminDb
      .from('group_archive_items')
      .update({ is_deleted: true })
      .eq('id', id)
      .contains('tags', ['petition_sig'])

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[Public Petition DELETE]', err)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const roles = collectUserRoles(
      user.app_metadata?.role,
      user.app_metadata?.roles,
      user.app_metadata?.role_scopes
    )
    if (!hasPermission(roles, 'officialDocs')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const adminDb = createAdminClient()

    // 1. Reorder signatures
    if (Array.isArray(body.orderedIds)) {
      const ids: string[] = body.orderedIds.map(String)
      await Promise.all(
        ids.map((id, idx) =>
          adminDb
            .from('group_archive_items')
            .update({ author_composer: String(idx + 1) })
            .eq('id', id)
            .contains('tags', ['petition_sig'])
        )
      )
      return NextResponse.json({ ok: true })
    }

    // 2. Edit a signature entry
    const id = String(body.id || '').trim()
    const fullName = String(body.fullName || '').trim()
    const roleTitle = String(body.roleTitle || '').trim()
    const signatureUrl = body.signatureUrl ? String(body.signatureUrl).trim() : undefined

    if (!id || !fullName) {
      return NextResponse.json({ error: 'id and fullName are required.' }, { status: 400 })
    }
    if (signatureUrl && !signatureUrl.startsWith('data:image/')) {
      return NextResponse.json({ error: 'Invalid signature image.' }, { status: 400 })
    }

    const updatePayload: Record<string, unknown> = {
      title: fullName,
      description: roleTitle || null,
    }
    if (signatureUrl) updatePayload.file_url = signatureUrl

    const { data, error } = await adminDb
      .from('group_archive_items')
      .update(updatePayload)
      .eq('id', id)
      .contains('tags', ['petition_sig'])
      .select('id, title, description, file_url, created_at')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({
      signature: {
        id: data.id,
        fullName: data.title,
        roleTitle: data.description || '',
        signatureUrl: data.file_url || '',
        createdAt: data.created_at,
      },
    })
  } catch (err) {
    console.error('[Public Petition PATCH]', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}
