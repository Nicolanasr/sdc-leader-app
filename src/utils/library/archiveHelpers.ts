import { GoogleGenAI } from '@google/genai'
import { google } from 'googleapis'
import { Readable } from 'stream'

export const LIBRARY_MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
]

export const LIBRARY_VALID_CATEGORIES = [
  'books_manuals',
  'training_materials',
  'songs_chansonnier',
  'ceremonials_prayers',
  'brand_assets',
  'maps_blueprints',
  'safety_protocols',
  'admin_archives',
]

export const LIBRARY_CATEGORY_NAMES: Record<string, string> = {
  books_manuals: 'Scout Books & Handbooks',
  training_materials: 'Training & Technical Sheets',
  songs_chansonnier: 'Songbook & Chants',
  ceremonials_prayers: 'Ceremonials & Prayers',
  brand_assets: 'Brand Assets & Insignia',
  maps_blueprints: 'Camp Blueprints & Maps',
  safety_protocols: 'Safety & Medical Protocols',
  admin_archives: 'Administrative Archives',
}

export function resolveLibraryMediaType(mimeType: string, fileName: string): string {
  const ft = mimeType.toLowerCase()
  const fn = fileName.toLowerCase()
  if (ft.includes('audio') || fn.endsWith('.mp3') || fn.endsWith('.m4a') || fn.endsWith('.wav')) return 'audio'
  if (ft.includes('video') || fn.endsWith('.mp4') || fn.endsWith('.mov') || fn.endsWith('.webm')) return 'doc'
  if (ft.includes('image') || fn.endsWith('.png') || fn.endsWith('.jpg') || fn.endsWith('.jpeg') || fn.endsWith('.svg')) return 'image'
  if (ft.includes('word') || ft.startsWith('text/') || fn.endsWith('.doc') || fn.endsWith('.docx') || fn.endsWith('.txt') || fn.endsWith('.srt')) return 'doc'
  return 'pdf'
}

export async function getOrCreateDriveSubfolder(drive: any, parentId: string, folderName: string): Promise<string> {
  const sanitized = folderName.replace(/['\\]/g, '').trim()
  const query = `'${parentId}' in parents and name = '${sanitized}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  try {
    const res = await drive.files.list({ q: query, fields: 'files(id, name)' })
    if (res.data.files && res.data.files.length > 0 && res.data.files[0].id) {
      return res.data.files[0].id
    }
    const createRes = await drive.files.create({
      requestBody: { name: sanitized, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] },
      fields: 'id',
    })
    return createRes.data.id || parentId
  } catch {
    return parentId
  }
}

export async function uploadBufferToLibraryDrive(params: {
  buffer: Buffer
  fileName: string
  mimeType: string
  groupName: string
  category: string
  folderName?: string | null
}) {
  const clientId = process.env.GDRIVE_CLIENT_ID
  const clientSecret = process.env.GDRIVE_CLIENT_SECRET
  const refreshToken = process.env.GDRIVE_REFRESH_TOKEN
  const rootFolderId = process.env.GDRIVE_FOLDER_ID || '1ZDlCSNCqNsszLEl4KEYTkDs8maM0s93R'

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Google Drive credentials are not configured.')
  }

  const auth = new google.auth.OAuth2(clientId, clientSecret)
  auth.setCredentials({ refresh_token: refreshToken })
  const drive = google.drive({ version: 'v3', auth })

  const groupFolderId = await getOrCreateDriveSubfolder(drive, rootFolderId, params.groupName)
  const libraryFolderId = await getOrCreateDriveSubfolder(drive, groupFolderId, 'Scout Library & Archive')
  const categoryFolderId = await getOrCreateDriveSubfolder(
    drive,
    libraryFolderId,
    LIBRARY_CATEGORY_NAMES[params.category] || 'General Resources'
  )
  const targetFolderId = params.folderName
    ? await getOrCreateDriveSubfolder(drive, categoryFolderId, params.folderName)
    : categoryFolderId

  const stream = new Readable()
  stream.push(params.buffer)
  stream.push(null)

  const response = await drive.files.create({
    requestBody: { name: params.fileName, parents: [targetFolderId] },
    media: { mimeType: params.mimeType, body: stream },
    fields: 'id, name, webViewLink, webContentLink',
  })

  const driveFileId = response.data.id || null
  const fileUrl = response.data.webViewLink || response.data.webContentLink || null

  if (driveFileId) {
    try {
      await drive.permissions.create({
        fileId: driveFileId,
        requestBody: { role: 'reader', type: 'anyone' },
      })
    } catch {
      // Non-fatal
    }
  }

  return { driveFileId, fileUrl }
}

export async function analyzeBufferWithGemini(params: {
  buffer: Buffer
  mimeType: string
  fileName: string
  existingFolders: string[]
  existingTags: string[]
}) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.')
  }

  let mimeType = params.mimeType
  if (!mimeType || mimeType === 'application/octet-stream') {
    const lower = params.fileName.toLowerCase()
    if (lower.endsWith('.pdf')) mimeType = 'application/pdf'
    else if (lower.endsWith('.png')) mimeType = 'image/png'
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mimeType = 'image/jpeg'
    else if (lower.endsWith('.txt') || lower.endsWith('.srt')) mimeType = 'text/plain'
  }

  const prompt = `Analyze this Lebanese Scout document/file (${params.fileName}) and return ONLY valid JSON with these exact keys:
{
  "title": "concise descriptive title in the document's primary language (Arabic/French/English), including circular/reference number and date if present",
  "category": "one of: ${LIBRARY_VALID_CATEGORIES.join(', ')}",
  "folder_name": "choose the best matching folder from ${JSON.stringify(params.existingFolders)}, or a short clean Arabic folder name if none fits",
  "document_year": 2026,
  "tags": ["3 to 6 concise tags, preferring existing tags from ${JSON.stringify(params.existingTags)} plus year and Franco equivalent if helpful"],
  "description": "1 concise line summarizing reference number, date, and key subject",
  "extracted_text": "clean transcription of the key text, names, groups, dates, locations, and reference numbers inside the file (up to 3000 characters) for full-text search"
}`

  const ai = new GoogleGenAI({ apiKey })
  const base64Data = params.buffer.toString('base64')
  let lastError: unknown = null

  for (const model of LIBRARY_MODEL_CANDIDATES) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [{ inlineData: { mimeType, data: base64Data } }, { text: prompt }],
          },
        ],
        config: { responseMimeType: 'application/json' },
      })

      const rawText = (res.text || '').trim()
      const jsonMatch = rawText.match(/\{[\s\S]*\}/)
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText)

      const category = LIBRARY_VALID_CATEGORIES.includes(parsed.category) ? parsed.category : 'admin_archives'
      const yearNum = parseInt(String(parsed.document_year || ''), 10)
      const documentYear =
        yearNum >= 1950 && yearNum <= 2100 ? yearNum : new Date().getFullYear()
      const tags = Array.isArray(parsed.tags)
        ? parsed.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
        : []

      return {
        title: String(parsed.title || params.fileName).trim(),
        category,
        folder_name: String(parsed.folder_name || '').trim() || null,
        document_year: documentYear,
        tags,
        description: String(parsed.description || '').trim() || null,
        searchable_text: String(parsed.extracted_text || '').trim().slice(0, 4000) || null,
      }
    } catch (err) {
      lastError = err
    }
  }

  throw lastError || new Error('All Gemini models failed to analyze file.')
}

export async function extractSearchableTextBestEffort(params: {
  buffer: Buffer
  mimeType: string
  fileName: string
}): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey || params.buffer.length === 0 || params.buffer.length > 20 * 1024 * 1024) {
    return null
  }

  let mimeType = params.mimeType
  if (!mimeType || mimeType === 'application/octet-stream') {
    const lower = params.fileName.toLowerCase()
    if (lower.endsWith('.pdf')) mimeType = 'application/pdf'
    else if (lower.endsWith('.png')) mimeType = 'image/png'
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mimeType = 'image/jpeg'
    else if (lower.endsWith('.txt') || lower.endsWith('.srt')) mimeType = 'text/plain'
  }

  // Only extract from PDFs, images, and text files (skip audio/video)
  if (!mimeType.includes('pdf') && !mimeType.startsWith('image/') && !mimeType.startsWith('text/')) {
    return null
  }

  if (mimeType.startsWith('text/')) {
    return params.buffer.toString('utf8').replace(/^\uFEFF/, '').trim().slice(0, 4000) || null
  }

  const ai = new GoogleGenAI({ apiKey })
  const base64Data = params.buffer.toString('base64')
  const prompt = `Transcribe the key text, names, groups, dates, locations, and reference numbers in this file (${params.fileName}) as plain text (up to 3500 characters) for search indexing.`

  for (const model of LIBRARY_MODEL_CANDIDATES) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [{ inlineData: { mimeType, data: base64Data } }, { text: prompt }],
          },
        ],
      })
      const txt = (res.text || '').trim().slice(0, 4000)
      if (txt) return txt
    } catch {
      // Try next candidate
    }
  }
  return null
}
