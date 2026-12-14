'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import {
  FileText,
  Printer,
  Archive,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Upload,
  Eye,
  Edit3,
  Trash2,
  Loader2,
  Wand2,
  Bold,
  Italic,
  Underline,
  List,
  RemoveFormatting,
} from 'lucide-react'

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']

function toArabicDigits(input: string): string {
  return input.replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] || d)
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function textToRichHtml(text: string): string {
  return escapeHtml(text).replace(/\n/g, '<br>')
}

function sanitizeRichHtml(html: string): string {
  if (typeof window === 'undefined') return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'BR', 'P', 'DIV', 'UL', 'OL', 'LI', 'SPAN'])
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent || '')
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const el = node as HTMLElement
    const inner = Array.from(el.childNodes).map(walk).join('')
    if (!allowed.has(el.tagName)) return inner
    const tag = el.tagName.toLowerCase()
    if (tag === 'br') return '<br>'
    return `<${tag}>${inner}</${tag}>`
  }
  return Array.from(doc.body.childNodes).map(walk).join('')
}

function stripHtml(html: string): string {
  if (typeof window === 'undefined') return html.replace(/<[^>]+>/g, ' ')
  const div = document.createElement('div')
  div.innerHTML = html
  return (div.innerText || div.textContent || '').trim()
}

interface PresetTemplate {
  id: string
  label: string
  salutation: string
  subject: string
  greeting: string
  body: string
  closing: string
}

const PRESETS: PresetTemplate[] = [
  {
    id: 'schedule_change',
    label: 'تعديل توقيت الاجتماع',
    salutation: 'حضرة الاهالي الكرام،',
    subject: 'تعديل توقيت الاجتماع الاسبوعي',
    greeting: 'تحية كشفية و بعد...',
    body: 'يهمنا ابلاغكم بتعديل توقيت الاجتماع الاسبوعي ليصبح كل نهار سبت من الساعة ٢:٣٠ ولغاية الساعة ٤:٣٠ ب.ظ، وذلك ابتداءً من نهار السبت الواقع في ...',
    closing: 'ودمتم ذخرا للحركة الكشفية ...',
  },
  {
    id: 'activity_invite',
    label: 'دعوة لنشاط / رحلة',
    salutation: 'حضرة الاهالي الكرام،',
    subject: 'دعوة للمشاركة في نشاط كشفي',
    greeting: 'تحية كشفية و بعد...',
    body: 'يسرّ قيادة الفوج دعوتكم لمشاركة أولادكم في النشاط الكشفي الذي سيقام نهار ... في ... من الساعة ... ولغاية الساعة ...\n\nيرجى الالتزام باللباس الكشفي الكامل وإحضار الزوادة والماء.',
    closing: 'ودمتم ذخرا للحركة الكشفية ...',
  },
  {
    id: 'camp_circular',
    label: 'تعميم مخيم',
    salutation: 'حضرة الاهالي الكرام،',
    subject: 'تعميم حول المخيم الكشفي',
    greeting: 'تحية كشفية و بعد...',
    body: 'تعلن قيادة فوج سان جان مارك عن إقامة المخيم الكشفي السنوي من تاريخ ... ولغاية ... في ...\n\nبدل الاشتراك: ... ل.ل / $\nآخر مهلة لتأكيد المشاركة: ...',
    closing: 'ودمتم ذخرا للحركة الكشفية ...',
  },
  {
    id: 'general',
    label: 'تعميم إداري عام',
    salutation: 'حضرة القادة والأهالي الكرام،',
    subject: 'تعميم إداري',
    greeting: 'تحية كشفية و بعد...',
    body: 'نرجو منكم الاطلاع على التعميم التالي والعمل بمضمونه...',
    closing: 'ودمتم ذخرا للحركة الكشفية ...',
  },
]

const BRAND_STORAGE_KEY = 'sdc_official_letter_branding_v1'

interface SavedBranding {
  logoDataUrl?: string
  stampDataUrl?: string
  secSigDataUrl?: string
  chefSigDataUrl?: string
  leftOrg?: string
  leftCommissariat?: string
  leftGroup?: string
  rightOrg?: string
  rightCommissariat?: string
  rightGroup?: string
  secTitle?: string
  secName?: string
  chefTitle?: string
  chefName?: string
}

export default function OfficialDocsClient() {
  const now = new Date()
  const defaultDate = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`

  const [hydrated, setHydrated] = useState(false)

  // Letterhead (editable & auto-saved)
  const [leftOrg, setLeftOrg] = useState('Scouts des Cèdres')
  const [leftCommissariat, setLeftCommissariat] = useState('Commissariat Jbeil')
  const [leftGroup, setLeftGroup] = useState('Group Saint Jean-Marc')
  const [rightOrg, setRightOrg] = useState('جمعية كشافة الارز')
  const [rightCommissariat, setRightCommissariat] = useState('مفوضية جبيل')
  const [rightGroup, setRightGroup] = useState('فوج سان جان مارك')

  // Dynamic metadata (100% overridable)
  const [useArabicDigits, setUseArabicDigits] = useState(true)
  const [dateStr, setDateStr] = useState(defaultDate)
  const [sNumber, setSNumber] = useState(`${now.getFullYear()}/1`)

  // AI Draft
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiGenerating, setAiGenerating] = useState(false)

  // Content
  const [salutation, setSalutation] = useState(PRESETS[0].salutation)
  const [subject, setSubject] = useState(PRESETS[0].subject)
  const [greeting, setGreeting] = useState(PRESETS[0].greeting)
  const [bodyHtml, setBodyHtml] = useState(() => textToRichHtml(PRESETS[0].body))
  const [closing, setClosing] = useState(PRESETS[0].closing)
  const editorRef = useRef<HTMLDivElement>(null)

  // Signatories & Stamp
  const [secTitle, setSecTitle] = useState('أمين سرّ الفوج')
  const [secName, setSecName] = useState('القائدة بيتينا ابي حنا')
  const [chefTitle, setChefTitle] = useState('قائد الفوج')
  const [chefName, setChefName] = useState('القائدة غنوى العنيسي')
  const [showStamp, setShowStamp] = useState(true)

  const [logoDataUrl, setLogoDataUrl] = useState<string>('/sdc-logo.png')
  const [stampDataUrl, setStampDataUrl] = useState<string>('/foj-khatem.png')
  const [secSigDataUrl, setSecSigDataUrl] = useState<string>('/sig-petina.png')
  const [chefSigDataUrl, setChefSigDataUrl] = useState<string>('/sig-ghinwa.png')

  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit')
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    let hasSavedNames = false
    try {
      const saved = localStorage.getItem(BRAND_STORAGE_KEY)
      if (saved) {
        const b = JSON.parse(saved) as SavedBranding
        if (b.logoDataUrl) setLogoDataUrl(b.logoDataUrl)
        if (b.stampDataUrl) setStampDataUrl(b.stampDataUrl)
        if (b.secSigDataUrl) setSecSigDataUrl(b.secSigDataUrl)
        if (b.chefSigDataUrl) setChefSigDataUrl(b.chefSigDataUrl)
        if (b.leftOrg) setLeftOrg(b.leftOrg)
        if (b.leftCommissariat) setLeftCommissariat(b.leftCommissariat)
        if (b.leftGroup) setLeftGroup(b.leftGroup)
        if (b.rightOrg) setRightOrg(b.rightOrg)
        if (b.rightCommissariat) setRightCommissariat(b.rightCommissariat)
        if (b.rightGroup) setRightGroup(b.rightGroup)
        if (b.secTitle) setSecTitle(b.secTitle)
        if (b.secName) {
          setSecName(b.secName)
          hasSavedNames = true
        }
        if (b.chefTitle) setChefTitle(b.chefTitle)
        if (b.chefName) {
          setChefName(b.chefName)
          hasSavedNames = true
        }
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true)
    }

    fetch('/api/group/documents/archive')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return
        if (data.suggestedSNumber) setSNumber(data.suggestedSNumber)
        if (!hasSavedNames) {
          if (data.chefName) setChefName(data.chefName)
          if (data.secretaryName) setSecName(data.secretaryName)
        }
      })
      .catch(() => {})
  }, [])

  // Auto-persist branding, logos, stamp, and signatures whenever updated
  useEffect(() => {
    if (!hydrated) return
    try {
      const payload: SavedBranding = {
        logoDataUrl,
        stampDataUrl,
        secSigDataUrl,
        chefSigDataUrl,
        leftOrg,
        leftCommissariat,
        leftGroup,
        rightOrg,
        rightCommissariat,
        rightGroup,
        secTitle,
        secName,
        chefTitle,
        chefName,
      }
      localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // ignore quota errors
    }
  }, [
    hydrated,
    logoDataUrl,
    stampDataUrl,
    secSigDataUrl,
    chefSigDataUrl,
    leftOrg,
    leftCommissariat,
    leftGroup,
    rightOrg,
    rightCommissariat,
    rightGroup,
    secTitle,
    secName,
    chefTitle,
    chefName,
  ])

  const handleImageUpload = (
    file: File | undefined,
    setter: (val: string) => void
  ) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : ''
      setter(url)
    }
    reader.readAsDataURL(file)
  }

  const formatNum = (val: string) => (useArabicDigits ? toArabicDigits(val) : val)
  const displayDate = useMemo(() => formatNum(dateStr), [dateStr, useArabicDigits])
  const displaySNumber = useMemo(() => formatNum(sNumber), [sNumber, useArabicDigits])

  const setEditorBodyText = (plainText: string) => {
    const html = textToRichHtml(plainText)
    setBodyHtml(html)
    if (editorRef.current) editorRef.current.innerHTML = html
  }

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== bodyHtml) {
      editorRef.current.innerHTML = bodyHtml
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileTab])

  const execRichCmd = (cmd: string) => {
    editorRef.current?.focus()
    document.execCommand(cmd, false)
    if (editorRef.current) {
      setBodyHtml(editorRef.current.innerHTML)
    }
  }

  const applyPreset = (p: PresetTemplate) => {
    setSalutation(p.salutation)
    setSubject(p.subject)
    setGreeting(p.greeting)
    setEditorBodyText(p.body)
    setClosing(p.closing)
  }

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return
    setAiGenerating(true)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/group/documents/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'AI generation failed')
      if (data.salutation) setSalutation(data.salutation)
      if (data.subject) setSubject(data.subject)
      if (data.greeting) setGreeting(data.greeting)
      if (data.body) setEditorBodyText(data.body)
      if (data.closing) setClosing(data.closing)
      setStatusMsg({ type: 'ok', text: 'AI drafted your Arabic circular & subject.' })
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'AI generation failed',
      })
    } finally {
      setAiGenerating(false)
    }
  }

  const handlePrintPdf = () => {
    const origin = window.location.origin
    const resolveAsset = (u: string) => (u.startsWith('/') ? `${origin}${u}` : u)
    const logoHtml = `<img src="${resolveAsset(logoDataUrl || '/sdc-logo.png')}" alt="Logo" style="height:108px;width:108px;object-fit:contain;" />`

    const stampHtml =
      showStamp && stampDataUrl
        ? `<img src="${resolveAsset(stampDataUrl)}" alt="Stamp" style="height:108px;width:108px;object-fit:contain;opacity:0.92;" />`
        : ''

    const secSigHtml = secSigDataUrl
      ? `<img src="${resolveAsset(secSigDataUrl)}" alt="Secretary signature" style="max-height:36px;max-width:105px;object-fit:contain;mix-blend-mode:multiply;filter:grayscale(100%) contrast(220%) brightness(115%);" />`
      : ''

    const chefSigHtml = chefSigDataUrl
      ? `<img src="${resolveAsset(chefSigDataUrl)}" alt="Chef signature" style="max-height:36px;max-width:105px;object-fit:contain;mix-blend-mode:multiply;filter:grayscale(100%) contrast(220%) brightness(115%);" />`
      : ''

    const html = `<!doctype html>
<html lang="ar">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(subject || 'تعميم رسمي')}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&family=Tinos:wght@400;700&display=swap');
    @page { size: A4 portrait; margin: 14mm 18mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: 'Times New Roman', 'Tinos', 'Noto Naskh Arabic', Times, serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 100%;
      min-height: 266mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #ffffff;
    }
    .header {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid #0f172a;
    }
    .header-left { text-align: left; font-size: 13px; line-height: 1.45; font-weight: 400; font-family: Arial, Helvetica, sans-serif; }
    .header-right { text-align: right; font-size: 13px; line-height: 1.5; font-weight: 400; }
    .meta { display: flex; justify-content: flex-end; padding-top: 12px; font-size: 13px; line-height: 1.7; font-weight: 400; }
    .salutation { text-align: center; font-size: 16px; font-weight: 700; margin: 18px 0 28px; }
    .subject { font-size: 14px; font-weight: 400; margin-bottom: 14px; }
    .greeting { font-size: 14px; font-weight: 400; padding-right: 64px; margin-bottom: 16px; }
    .body { font-size: 14px; font-weight: 400; line-height: 1.9; }
    .body ul { list-style: disc; padding-right: 22px; margin: 6px 0; }
    .body ol { list-style: decimal; padding-right: 22px; margin: 6px 0; }
    .closing { display: flex; justify-content: flex-end; margin-top: 44px; font-size: 14px; font-weight: 400; }
    .footer {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      align-items: end;
      text-align: center;
      gap: 16px;
      padding-top: 40px;
      font-size: 13px;
    }
    .sig-box { height: 56px; display: flex; align-items: center; justify-content: center; margin: 6px 0; }
  </style>
</head>
<body>
  <div class="sheet">
    <div>
      <div class="header">
        <div class="header-left" dir="ltr">
          <div>${escapeHtml(leftOrg)}</div>
          <div>${escapeHtml(leftCommissariat)}</div>
          <div>${escapeHtml(leftGroup)}</div>
        </div>
        <div style="display:flex;justify-content:center;">${logoHtml}</div>
        <div class="header-right" dir="rtl">
          <div>${escapeHtml(rightOrg)}</div>
          <div>${escapeHtml(rightCommissariat)}</div>
          <div>${escapeHtml(rightGroup)}</div>
        </div>
      </div>

      <div class="meta" dir="rtl">
        <div style="text-align:left;">
          <div>في ${escapeHtml(displayDate)}</div>
          <div>ص ${escapeHtml(displaySNumber)}</div>
        </div>
      </div>

      <div class="salutation" dir="rtl">${escapeHtml(salutation)}</div>

      <div dir="rtl">
        <div class="subject">الموضوع : ${escapeHtml(subject)}</div>
        <div class="greeting">${escapeHtml(greeting)}</div>
        <div class="body">${sanitizeRichHtml(bodyHtml)}</div>
      </div>

      <div class="closing" dir="rtl">
        <div>${escapeHtml(closing)}</div>
      </div>
    </div>

    <div class="footer" dir="rtl">
      <div>
        <div>${escapeHtml(secTitle)}</div>
        <div class="sig-box">${secSigHtml}</div>
        <div>${escapeHtml(secName)}</div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;">${stampHtml}</div>
      <div>
        <div>${escapeHtml(chefTitle)}</div>
        <div class="sig-box">${chefSigHtml}</div>
        <div>${escapeHtml(chefName)}</div>
      </div>
    </div>
  </div>
</body>
</html>`

    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    document.body.appendChild(iframe)

    const doc = iframe.contentWindow?.document
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe)
      return
    }
    doc.open()
    doc.write(html)
    doc.close()

    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe)
        }, 1000)
      }, 250)
    }
  }

  const handleSaveAndArchive = async (alsoPrint = false) => {
    setSaving(true)
    setStatusMsg(null)

    const fullText = [
      `${leftOrg} | ${leftCommissariat} | ${leftGroup}`,
      `${rightOrg} | ${rightCommissariat} | ${rightGroup}`,
      `في ${displayDate}`,
      `ص ${displaySNumber}`,
      salutation,
      `الموضوع : ${subject}`,
      greeting,
      stripHtml(bodyHtml),
      closing,
      `${secTitle}: ${secName}`,
      `${chefTitle}: ${chefName}`,
    ].join('\n')

    try {
      const res = await fetch('/api/group/documents/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          sNumber,
          dateText: displayDate,
          salutation,
          year: new Date().getFullYear(),
          fullText,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Archive failed')
      setStatusMsg({
        type: 'ok',
        text: `Saved & archived to Library (${data.item?.title || subject}).`,
      })
      const parts = sNumber.split('/')
      if (parts.length === 2 && !Number.isNaN(Number(parts[1]))) {
        setSNumber(`${parts[0]}/${Number(parts[1]) + 1}`)
      }
      if (alsoPrint) {
        handlePrintPdf()
      }
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not archive letter',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&family=Tinos:wght@400;700&display=swap');
      `}</style>
      {/* Header Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-900 text-white flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900">Official Letters &amp; Circulars (أوراق رسمية)</h1>
            <p className="text-xs text-slate-500">
              AI Arabic writer, auto S-number &amp; date, auto-saved logos/signatures, PDF export &amp; auto-archive.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/sign/2026-47"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold"
          >
            كتاب التواقيع العام (ص ٢٠٢٦/٤٧)
          </Link>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => handleSaveAndArchive(true)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-900 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Archive className="h-4 w-4" />
            {saving ? 'Archiving...' : 'Save, Archive & PDF'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-2xl border text-xs font-bold ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMsg.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          {statusMsg.type === 'ok' && (
            <Link href="/group/dashboard/library" className="underline text-emerald-950 shrink-0">
              View in Library →
            </Link>
          )}
        </div>
      )}

      {/* Mobile Switcher */}
      <div className="flex xl:hidden gap-2">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border cursor-pointer ${
            mobileTab === 'edit' ? 'bg-teal-900 text-white border-teal-900' : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit Template
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border cursor-pointer ${
            mobileTab === 'preview' ? 'bg-teal-900 text-white border-teal-900' : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          Live A4 Preview
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Editor Column */}
        <div className={`xl:col-span-5 space-y-3 ${mobileTab === 'preview' ? 'hidden xl:block' : ''}`}>
          {/* AI Writer */}
          <div className="bg-gradient-to-br from-teal-50 to-white p-3.5 rounded-2xl border border-teal-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-teal-950">
              <Wand2 className="h-4 w-4 text-teal-700" />
              AI Circular Writer (Writes الموضوع &amp; Text in Arabic)
            </div>
            <textarea
              rows={2}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Tell AI what you want (EN, FR, Arabizi, or AR) — e.g. 'Tell parents Saturday meeting is 2:30 to 4:30 starting Dec 12'"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-teal-200 bg-white focus:outline-none focus:border-teal-600"
            />
            <button
              type="button"
              onClick={handleAiGenerate}
              disabled={aiGenerating || !aiPrompt.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-teal-900 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {aiGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {aiGenerating ? 'Writing Arabic Circular...' : 'Generate Arabic Circular & الموضوع'}
            </button>
          </div>

          {/* Presets */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Quick Circular Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-teal-50 hover:text-teal-900 border border-slate-200 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Fields */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-800">Dynamic Metadata (Editable)</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useArabicDigits}
                  onChange={(e) => setUseArabicDigits(e.target.checked)}
                />
                Arabic digits (٠-٩)
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Date (في)</label>
                <input
                  type="text"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">S Number (ص)</label>
                <input
                  type="text"
                  value={sNumber}
                  onChange={(e) => setSNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div dir="rtl" className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">التوجيه (Salutation)</label>
                <input
                  type="text"
                  value={salutation}
                  onChange={(e) => setSalutation(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">الموضوع (Subject)</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">التحية الافتتاحية</label>
                <input
                  type="text"
                  value={greeting}
                  onChange={(e) => setGreeting(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-500">نص التعميم (Body — Rich Text)</label>
                  <div className="flex items-center gap-1" dir="ltr">
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); execRichCmd('bold') }}
                      title="Bold (Ctrl+B)"
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); execRichCmd('italic') }}
                      title="Italic"
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); execRichCmd('underline') }}
                      title="Underline"
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <Underline className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); execRichCmd('insertUnorderedList') }}
                      title="Bullet List"
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); execRichCmd('removeFormat') }}
                      title="Clear Formatting"
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <RemoveFormatting className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => setBodyHtml(e.currentTarget.innerHTML)}
                  className="w-full min-h-[140px] px-3 py-2 text-sm rounded-xl border border-slate-200 leading-relaxed focus:outline-none focus:border-teal-600 bg-white [&_ul]:list-disc [&_ul]:pr-5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">الختام (Closing)</label>
                <input
                  type="text"
                  value={closing}
                  onChange={(e) => setClosing(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>
            </div>
          </div>

          {/* Letterhead, Signatures & Stamp */}
          <details className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
            <summary className="text-xs font-black text-slate-800 cursor-pointer flex items-center justify-between">
              <span>Letterhead, Logo, Stamp &amp; Signatures</span>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                Auto-saved
              </span>
            </summary>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <input value={leftOrg} onChange={(e) => setLeftOrg(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" placeholder="Left Org" />
              <input dir="rtl" value={rightOrg} onChange={(e) => setRightOrg(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" placeholder="Right Org" />
              <input value={leftCommissariat} onChange={(e) => setLeftCommissariat(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
              <input dir="rtl" value={rightCommissariat} onChange={(e) => setRightCommissariat(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
              <input value={leftGroup} onChange={(e) => setLeftGroup(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
              <input dir="rtl" value={rightGroup} onChange={(e) => setRightGroup(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
            </div>

            <div dir="rtl" className="grid grid-cols-2 gap-2 pt-1">
              <input value={secTitle} onChange={(e) => setSecTitle(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
              <input value={chefTitle} onChange={(e) => setChefTitle(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
              <input value={secName} onChange={(e) => setSecName(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
              <input value={chefName} onChange={(e) => setChefName(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200" />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
              {[
                { label: 'Group Logo', val: logoDataUrl, set: setLogoDataUrl },
                { label: 'Group Stamp', val: stampDataUrl, set: setStampDataUrl },
                { label: 'Secretary Sig', val: secSigDataUrl, set: setSecSigDataUrl },
                { label: 'Chef Sig', val: chefSigDataUrl, set: setChefSigDataUrl },
              ].map((img) => (
                <div key={img.label} className="flex items-center gap-1">
                  <label className="flex-1 flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-dashed border-slate-300 cursor-pointer hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{img.val ? `${img.label} ✓` : img.label}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], img.set)}
                    />
                  </label>
                  {img.val && (
                    <button
                      type="button"
                      onClick={() => img.set('')}
                      title={`Remove ${img.label}`}
                      className="p-2 rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer pt-1">
              <input type="checkbox" checked={showStamp} onChange={(e) => setShowStamp(e.target.checked)} />
              Show stamp on document
            </label>
          </details>
        </div>

        {/* Live A4 Preview Column */}
        <div className={`xl:col-span-7 ${mobileTab === 'edit' ? 'hidden xl:block' : ''}`}>
          <div
            style={{ fontFamily: "'Times New Roman', 'Tinos', 'Noto Naskh Arabic', Times, serif" }}
            className="bg-white border border-slate-300 shadow-sm rounded-2xl mx-auto w-full max-w-[794px] min-h-[700px] sm:min-h-[1040px] p-4 sm:p-10 flex flex-col justify-between text-slate-900"
          >
            <div>
              {/* 3-Column Letterhead */}
              <div className="grid grid-cols-3 items-center gap-3 pb-3 border-b border-slate-900">
                <div className="text-left text-xs sm:text-sm leading-snug font-normal" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }} dir="ltr">
                  <div>{leftOrg}</div>
                  <div>{leftCommissariat}</div>
                  <div>{leftGroup}</div>
                </div>

                <div className="flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoDataUrl || '/sdc-logo.png'} alt="Scouts des Cèdres" className="h-24 w-24 sm:h-28 sm:w-28 object-contain" />
                </div>

                <div className="text-right text-xs sm:text-sm leading-snug font-normal" dir="rtl">
                  <div>{rightOrg}</div>
                  <div>{rightCommissariat}</div>
                  <div>{rightGroup}</div>
                </div>
              </div>

              {/* Date & S Number */}
              <div dir="rtl" className="flex justify-end pt-3">
                <div className="text-left text-xs sm:text-sm leading-relaxed font-normal">
                  <div>في {displayDate}</div>
                  <div>ص {displaySNumber}</div>
                </div>
              </div>

              {/* Salutation */}
              <div dir="rtl" className="text-center text-base sm:text-lg font-bold mt-4 mb-8">
                {salutation}
              </div>

              {/* Subject, Greeting, Body */}
              <div dir="rtl" className="space-y-4 text-sm sm:text-base leading-relaxed font-normal">
                <div>الموضوع : {subject}</div>
                <div className="pr-12 sm:pr-20">{greeting}</div>
                <div
                  className="font-normal leading-loose [&_ul]:list-disc [&_ul]:pr-6 [&_ol]:list-decimal [&_ol]:pr-6"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(bodyHtml) }}
                />
              </div>

              {/* Closing */}
              <div dir="rtl" className="flex justify-end mt-12">
                <div className="text-sm sm:text-base font-normal">{closing}</div>
              </div>
            </div>

            {/* Bottom Signatures & Stamp */}
            <div dir="rtl" className="grid grid-cols-3 items-end gap-4 pt-12 text-center text-xs sm:text-sm font-normal">
              <div className="space-y-2">
                <div>{secTitle}</div>
                <div className="h-12 flex items-center justify-center">
                  {secSigDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={secSigDataUrl} alt="Secretary signature" className="max-h-10 max-w-[105px] object-contain grayscale contrast-150 brightness-90" />
                  )}
                </div>
                <div>{secName}</div>
              </div>

              <div className="flex items-center justify-center">
                {showStamp &&
                  (stampDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={stampDataUrl} alt="Group stamp" className="h-28 w-28 object-contain opacity-92" />
                  ) : (
                    <div className="h-28 w-28 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 p-2">
                      ختم الفوج
                    </div>
                  ))}
              </div>

              <div className="space-y-2">
                <div>{chefTitle}</div>
                <div className="h-12 flex items-center justify-center">
                  {chefSigDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={chefSigDataUrl} alt="Chef signature" className="max-h-10 max-w-[105px] object-contain grayscale contrast-150 brightness-90" />
                  )}
                </div>
                <div>{chefName}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
