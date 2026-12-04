import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { GoogleGenAI } from '@google/genai'
import { google } from 'googleapis'

const MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
]

const VALID_CATEGORIES = [
  'books_manuals',
  'training_materials',
  'songs_chansonnier',
  'ceremonials_prayers',
  'brand_assets',
  'maps_blueprints',
  'safety_protocols',
  'admin_archives',
]

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const currentRole = user.app_metadata?.role
    const roles: string[] = Array.from(
      new Set(
        [
          currentRole,
          ...(user.app_metadata?.roles || []),
          ...(user.app_metadata?.role_scopes || []),
        ].filter(Boolean)
      )
    )

    const allowedRoles = ['chef_groupe', 'assistant_chef_groupe', 'amin_serr_group', 'configurator']
    if (!roles.some((r) => allowedRoles.includes(r))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured.' }, { status: 500 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const driveFileId = (formData.get('driveFileId') as string)?.trim() || ''
    const existingFoldersRaw = (formData.get('existingFolders') as string) || '[]'
    const existingTagsRaw = (formData.get('existingTags') as string) || '[]'

    let buffer: Buffer | null = null
    let mimeType = ''
    let fileName = ''

    if (file && file.size > 0) {
      if (file.size > 20 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'File exceeds 20 MB limit for AI content analysis.' },
          { status: 400 }
        )
      }
      buffer = Buffer.from(await file.arrayBuffer())
      mimeType = file.type || 'application/pdf'
      fileName = file.name
    } else if (driveFileId) {
      const clientId = process.env.GDRIVE_CLIENT_ID
      const clientSecret = process.env.GDRIVE_CLIENT_SECRET
      const refreshToken = process.env.GDRIVE_REFRESH_TOKEN
      if (!clientId || !clientSecret || !refreshToken) {
        return NextResponse.json({ error: 'Google Drive credentials not configured.' }, { status: 500 })
      }
      const auth = new google.auth.OAuth2(clientId, clientSecret)
      auth.setCredentials({ refresh_token: refreshToken })
      const drive = google.drive({ version: 'v3', auth })

      const meta = await drive.files.get({ fileId: driveFileId, fields: 'name, mimeType, size' })
      const sizeNum = Number(meta.data.size || 0)
      if (sizeNum > 20 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'File exceeds 20 MB limit for AI content analysis.' },
          { status: 400 }
        )
      }
      fileName = meta.data.name || 'document'
      mimeType = meta.data.mimeType || 'application/pdf'
      const mediaRes = await drive.files.get(
        { fileId: driveFileId, alt: 'media' },
        { responseType: 'arraybuffer' }
      )
      buffer = Buffer.from(mediaRes.data as ArrayBuffer)
    } else {
      return NextResponse.json({ error: 'No file provided to analyze.' }, { status: 400 })
    }

    if (!mimeType || mimeType === 'application/octet-stream') {
      const lower = fileName.toLowerCase()
      if (lower.endsWith('.pdf')) mimeType = 'application/pdf'
      else if (lower.endsWith('.png')) mimeType = 'image/png'
      else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mimeType = 'image/jpeg'
      else if (lower.endsWith('.txt') || lower.endsWith('.srt')) mimeType = 'text/plain'
    }

    const prompt = `Analyze this Lebanese Scout document/file (${fileName}) and return ONLY valid JSON with these exact keys:
{
  "title": "concise descriptive title in the document's primary language (Arabic/French/English), including circular/reference number and date if present",
  "category": "one of: ${VALID_CATEGORIES.join(', ')}",
  "folder_name": "choose the best matching folder from ${existingFoldersRaw}, or a short clean Arabic folder name if none fits",
  "document_year": 2026,
  "tags": ["3 to 6 concise tags, preferring existing tags from ${existingTagsRaw} plus year and Franco equivalent if helpful"],
  "description": "1 concise line summarizing reference number, date, and key subject",
  "extracted_text": "clean transcription of the key text, names, groups, dates, locations, and reference numbers inside the file (up to 3000 characters) for full-text search"
}`

    const ai = new GoogleGenAI({ apiKey })
    const base64Data = buffer.toString('base64')
    let lastError: unknown = null

    for (const model of MODEL_CANDIDATES) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                { text: prompt },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
          },
        })

        const rawText = (res.text || '').trim()
        const jsonMatch = rawText.match(/\{[\s\S]*\}/)
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText)

        const category = VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'admin_archives'
        const yearNum = parseInt(String(parsed.document_year || ''), 10)
        const documentYear = yearNum >= 1950 && yearNum <= 2100 ? String(yearNum) : String(new Date().getFullYear())
        const tags = Array.isArray(parsed.tags)
          ? parsed.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
          : []

        return NextResponse.json({
          title: String(parsed.title || '').trim(),
          category,
          folder_name: String(parsed.folder_name || '').trim(),
          document_year: documentYear,
          tags,
          description: String(parsed.description || '').trim(),
          searchable_text: String(parsed.extracted_text || '').trim().slice(0, 4000),
        })
      } catch (err) {
        lastError = err
      }
    }

    throw lastError || new Error('All Gemini models failed to analyze file.')
  } catch (err: any) {
    console.error('[Library Analyze Error]:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to analyze file content.' },
      { status: 500 }
    )
  }
}
