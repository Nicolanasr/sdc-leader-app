import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { createClient } from '@/utils/supabase/server'
import { collectUserRoles, hasPermission } from '@/config/permissions'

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
    if (!hasPermission(roles, 'officialDocs')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()
    const prompt = String(body.prompt || '').trim()
    if (!prompt) {
      return NextResponse.json({ error: 'Please describe what the circular should say.' }, { status: 400 })
    }

    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured.' }, { status: 500 })
    }

    const ai = new GoogleGenAI({ apiKey })
    const systemPrompt = `You are the official Arabic secretary for Scouts des Cèdres (جمعية كشافة الأرز - مفوضية جبيل - فوج سان جان مارك) in Lebanon.
Convert the user's request (which may be in English, French, Arabic, or Lebanese Arabizi) into a formal, concise, respectful Lebanese Scouting official circular (تعميم / ورقة رسمية).
Return ONLY valid JSON with these exact keys (no markdown fences):
{
  "salutation": "e.g. حضرة الاهالي الكرام،",
  "subject": "concise Arabic title for الموضوع without the word الموضوع:",
  "greeting": "تحية كشفية و بعد...",
  "body": "formal Arabic body paragraph(s) with clear dates/times/details",
  "closing": "ودمتم ذخرا للحركة الكشفية ..."
}`

    const MODEL_CANDIDATES = [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
      'gemini-3.5-flash',
    ]

    let raw = ''
    let lastError: unknown = null
    for (const model of MODEL_CANDIDATES) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [
            { role: 'user', parts: [{ text: `${systemPrompt}\n\nUser request:\n${prompt}` }] },
          ],
        })
        raw = (response.text || '').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
        if (raw) break
      } catch (err) {
        lastError = err
      }
    }

    if (!raw) throw lastError || new Error('No response from AI')
    const parsed = JSON.parse(raw)

    return NextResponse.json({
      salutation: parsed.salutation || 'حضرة الاهالي الكرام،',
      subject: parsed.subject || '',
      greeting: parsed.greeting || 'تحية كشفية و بعد...',
      body: parsed.body || '',
      closing: parsed.closing || 'ودمتم ذخرا للحركة الكشفية ...',
    })
  } catch (err) {
    console.error('[Official Docs AI Generate]', err)
    return NextResponse.json(
      { error: 'AI generation failed. Please try again.' },
      { status: 500 }
    )
  }
}
