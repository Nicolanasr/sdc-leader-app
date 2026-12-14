import { NextRequest, NextResponse } from 'next/server'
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

    const roles = collectUserRoles(
      user.app_metadata?.role,
      user.app_metadata?.roles,
      user.app_metadata?.role_scopes
    )
    const groupId = user.app_metadata?.group_id as string | undefined
    if (!groupId || !hasPermission(roles, 'officialDocs')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const adminDb = createAdminClient()
    const year = new Date().getFullYear()

    const [groupRes, archivesRes, profilesRes] = await Promise.all([
      adminDb.from('groups').select('name').eq('id', groupId).maybeSingle(),
      adminDb
        .from('group_archive_items')
        .select('title, tags')
        .eq('group_id', groupId)
        .eq('category', 'admin_archives')
        .eq('document_year', year)
        .eq('is_deleted', false),
      adminDb
        .from('profiles')
        .select('full_name, role')
        .eq('group_id', groupId)
        .in('role', ['chef_groupe', 'amin_serr_group']),
    ])

    const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    const nonSigArchives = (archivesRes.data || []).filter(
      (r) => !Array.isArray(r.tags) || !r.tags.includes('petition_sig')
    )
    let maxSeq = year === 2026 ? 47 : 0
    for (const row of nonSigArchives) {
      const hay = toLatinDigits(`${row.title || ''} ${(row.tags || []).join(' ')}`)
      const m = hay.match(new RegExp(`${year}\\s*/\\s*(\\d+)`))
      if (m) {
        const n = parseInt(m[1], 10)
        if (n > maxSeq) maxSeq = n
      }
    }
    const nextSeq = Math.max(maxSeq, nonSigArchives.length) + 1
    const chefName = profilesRes.data?.find((p) => p.role === 'chef_groupe')?.full_name || ''
    const secretaryName = profilesRes.data?.find((p) => p.role === 'amin_serr_group')?.full_name || ''

    return NextResponse.json({
      year,
      nextSeq,
      suggestedSNumber: `${year}/${nextSeq}`,
      groupName: groupRes.data?.name || 'Group Saint Jean-Marc',
      chefName,
      secretaryName,
    })
  } catch (err) {
    console.error('[Official Docs GET]', err)
    return NextResponse.json({ error: 'Failed to load defaults' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const roles = collectUserRoles(
      user.app_metadata?.role,
      user.app_metadata?.roles,
      user.app_metadata?.role_scopes
    )
    const groupId = user.app_metadata?.group_id as string | undefined
    if (!groupId || !hasPermission(roles, 'officialDocs')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const subject = String(body.subject || '').trim()
    const sNumber = String(body.sNumber || '').trim()
    const dateText = String(body.dateText || '').trim()
    const salutation = String(body.salutation || '').trim()
    const fullText = String(body.fullText || '').trim()
    const year = Number(body.year) || new Date().getFullYear()

    if (!subject || !fullText) {
      return NextResponse.json({ error: 'Subject and document body are required.' }, { status: 400 })
    }

    const title = sNumber ? `تعميم ص ${sNumber} — ${subject}` : `تعميم — ${subject}`
    const description = [salutation, dateText ? `في ${dateText}` : ''].filter(Boolean).join(' • ')

    const adminDb = createAdminClient()
    const { data, error } = await adminDb
      .from('group_archive_items')
      .insert({
        group_id: groupId,
        title,
        description: description || null,
        category: 'admin_archives',
        branch_scope: 'all',
        media_type: 'doc',
        tags: ['تعميم', 'أوراق رسمية', ...(sNumber ? [sNumber] : []), String(year)],
        document_year: year,
        searchable_text: fullText,
        uploaded_by: user.id,
      })
      .select('id, title, created_at')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ item: data })
  } catch (err) {
    console.error('[Official Docs POST]', err)
    return NextResponse.json({ error: 'Failed to archive official document' }, { status: 500 })
  }
}
